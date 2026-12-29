import { createHash, randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { env, getRazorpayConfigStatus } from '../config/env.js';
import { logger } from '../config/logger.js';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { paymentRepository } from '../repositories/payment.repository.js';
import { profileRepository } from '../repositories/profile.repository.js';
import { propertyRepository } from '../repositories/property.repository.js';
import { receiptRepository } from '../repositories/receipt.repository.js';
import { taxRepository } from '../repositories/tax.repository.js';
import type { AuthenticatedUser, PaymentRecord } from '../types/domain.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { roundMoney, toDecimal, toPaise } from '../utils/money.js';
import { invalidateAnalyticsCache } from './analytics.service.js';
import { communicationService } from './communication.service.js';
import { resolvePaymentProvider, verifyRazorpayWebhookSignature } from './paymentProvider.js';

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        method?: string;
        error_description?: string;
      };
    };
    order?: {
      entity?: {
        id?: string;
        amount?: number;
        currency?: string;
      };
    };
  };
}

function buildReceiptSnapshot(params: {
  citizenName: string;
  citizenEmail: string;
  propertyNumber: string;
  propertyAddress: string;
  assessmentNumber: string;
  financialYear: string;
  payment: PaymentRecord;
}) {
  return {
    platformName: 'NIVARA',
    disclaimer:
      'NIVARA is a project platform. This receipt is not an official municipal government tax receipt.',
    citizenName: params.citizenName,
    citizenEmail: params.citizenEmail,
    propertyNumber: params.propertyNumber,
    propertyAddress: params.propertyAddress,
    assessmentNumber: params.assessmentNumber,
    financialYear: params.financialYear,
    amountPaid: params.payment.amount,
    currency: params.payment.currency,
    isSimulated: params.payment.is_simulated,
  };
}

export const paymentService = {
  getGatewayConfig() {
    const status = getRazorpayConfigStatus(env);
    return {
      razorpayEnabled: status.configured,
      razorpayMode: status.mode,
      keyId: status.configured ? (env.RAZORPAY_KEY_ID ?? null) : null,
      webhookConfigured: status.webhookConfigured,
      simulatedPaymentsEnabled: env.ENABLE_SIMULATED_PAYMENTS && env.NODE_ENV !== 'production',
      warnings: status.warnings,
      upiQr: {
        enabled: Boolean(env.UPI_QR_ASSET_URL),
        assetUrl: env.UPI_QR_ASSET_URL,
        instructions: 'Scan the supplied static QR, enter the exact payable amount, then submit your UTR for administrator verification.',
      },
    };
  },

  async submitUpiPayment(actor: AuthenticatedUser, input: { assessmentId: string; transactionReference: string; amount: number; paymentDate: string; paymentApp: string; remarks?: string; proofFilePath?: string }) {
    const adminClient = getSupabaseAdminClient();
    const bundle = await taxRepository.findAssessmentById(adminClient, input.assessmentId);
    if (!bundle) throw new NotFoundError('Tax assessment not found');
    if (bundle.assessment.owner_id !== actor.id) throw new ForbiddenError('You can only submit payment for your own assessment');
    const payable = toDecimal(bundle.assessment.outstanding_amount).toDecimalPlaces(2);
    if (!toDecimal(input.amount).toDecimalPlaces(2).eq(payable)) throw new BadRequestError('Submitted amount must exactly match the current outstanding balance', 'AMOUNT_MISMATCH');
    if (new Date(input.paymentDate).getTime() > Date.now()) throw new BadRequestError('Payment date cannot be in the future', 'INVALID_PAYMENT_DATE');
    const existing = await adminClient.from('payments').select('id').ilike('transaction_reference', input.transactionReference).maybeSingle();
    if (existing.data) throw new ConflictError('This UPI transaction reference has already been submitted');
    const payment = await paymentRepository.createUpiSubmission(adminClient, {
      assessment_id: bundle.assessment.id, citizen_id: actor.id, idempotency_key: `upi_${actor.id}_${randomUUID()}`,
      amount: roundMoney(payable), currency: 'INR', transaction_reference: input.transactionReference,
      payment_date: input.paymentDate, payment_method: input.paymentApp, payment_remarks: input.remarks ?? null,
      proof_file_path: input.proofFilePath ?? null,
    });
    await communicationService.dispatchEvent({ userId: actor.id, recipientEmail: actor.email, category: 'payment', type: 'payment_submitted', title: 'UPI payment submitted', message: `Your payment reference ${input.transactionReference} is awaiting administrator verification.`, entityType: 'payment', entityId: payment.id, templateName: 'admin_announcement', templateData: { title: 'UPI payment submitted', message: 'Your payment is awaiting administrator verification.' }, dedupeKey: `upi_submitted:${payment.id}` });
    return payment;
  },

  async createOrder(
    actor: AuthenticatedUser,
    input: {
      assessmentId: string;
      mode: 'razorpay' | 'simulated';
      idempotencyKey?: string;
    },
  ) {
    const adminClient = getSupabaseAdminClient();
    const assessmentBundle = await taxRepository.findAssessmentById(
      adminClient,
      input.assessmentId,
    );
    if (!assessmentBundle) {
      throw new NotFoundError('Tax assessment not found');
    }

    const { assessment } = assessmentBundle;
    if (assessment.owner_id !== actor.id) {
      throw new ForbiddenError('You can only initiate payment for your own tax assessment');
    }
    if (assessment.status === 'paid' || assessment.outstanding_amount <= 0) {
      throw new ConflictError('This tax assessment is already fully paid');
    }
    if (assessment.status === 'cancelled') {
      throw new BadRequestError('Cancelled tax assessments cannot be paid');
    }

    // Backend is always the sole authority for payable INR amount
    const payableAmount = toDecimal(assessment.outstanding_amount).toDecimalPlaces(2);
    if (payableAmount.lte(0)) {
      throw new BadRequestError(
        'Outstanding balance must be greater than zero',
        'INVALID_PAYMENT_AMOUNT',
      );
    }

    const idempotencyKey =
      input.idempotencyKey ??
      `idem_${actor.id.slice(0, 8)}_${assessment.id.slice(0, 8)}_${randomUUID().slice(0, 8)}`;

    const existing = await paymentRepository.findByIdempotencyKey(adminClient, idempotencyKey);
    if (existing) {
      if (existing.citizen_id !== actor.id) {
        throw new ConflictError('Idempotency key already belongs to another transaction');
      }
      if (existing.assessment_id !== assessment.id) {
        throw new ConflictError('Idempotency key belongs to a different tax assessment');
      }
      return {
        payment: existing,
        gatewayKeyId: existing.is_simulated ? undefined : env.RAZORPAY_KEY_ID,
        checkout: existing.is_simulated
          ? undefined
          : {
              keyId: env.RAZORPAY_KEY_ID ?? '',
              orderId: existing.gateway_order_id,
              amountPaise: toPaise(existing.amount),
              currency: existing.currency,
              mode: existing.gateway_mode ?? env.RAZORPAY_MODE,
            },
        idempotentReplay: true,
        isSimulated: existing.is_simulated,
      };
    }

    const property = await propertyRepository.findById(adminClient, assessment.property_id);
    const provider = resolvePaymentProvider(input.mode);
    const order = await provider.createOrder({
      amount: roundMoney(payableAmount),
      currency: 'INR',
      receiptRef: assessment.assessment_number,
      notes: {
        assessmentId: assessment.id,
        assessmentNumber: assessment.assessment_number,
        propertyNumber: property?.property_number ?? '',
        citizenId: actor.id,
      },
    });

    const payment = await paymentRepository.create(adminClient, {
      assessment_id: assessment.id,
      citizen_id: actor.id,
      idempotency_key: idempotencyKey,
      provider: order.provider,
      gateway_mode: order.gatewayMode,
      is_simulated: order.isSimulated,
      gateway_order_id: order.gatewayOrderId,
      amount: roundMoney(payableAmount),
      currency: 'INR',
    });

    return {
      payment,
      gatewayKeyId: order.keyId,
      checkout: order.isSimulated
        ? undefined
        : {
            keyId: order.keyId ?? '',
            orderId: order.gatewayOrderId,
            amountPaise: order.amountPaise,
            currency: order.currency,
            mode: order.gatewayMode,
          },
      isSimulated: order.isSimulated,
      simulatedCheckout: order.simulatedCheckout,
      idempotentReplay: false,
    };
  },

  async verifyPayment(
    actor: AuthenticatedUser,
    input: {
      paymentId: string;
      gatewayOrderId: string;
      gatewayPaymentId: string;
      gatewaySignature: string;
      paymentMethod?: string;
    },
  ) {
    const adminClient = getSupabaseAdminClient();
    const payment = await paymentRepository.findById(adminClient, input.paymentId);
    if (!payment) {
      throw new NotFoundError('Payment record not found');
    }
    if (payment.citizen_id !== actor.id) {
      throw new ForbiddenError('You are not authorized to verify this payment');
    }
    if (payment.gateway_order_id !== input.gatewayOrderId) {
      throw new BadRequestError('Gateway order ID mismatch', 'ORDER_MISMATCH');
    }

    if (payment.status === 'verified') {
      const existingReceipt = await receiptRepository.findByPaymentId(adminClient, payment.id);
      return {
        payment,
        receipt: existingReceipt,
        alreadyProcessed: true,
      };
    }

    const provider = resolvePaymentProvider(payment.provider as 'razorpay' | 'simulated');
    const signatureValid = provider.verifySignature({
      gatewayOrderId: input.gatewayOrderId,
      gatewayPaymentId: input.gatewayPaymentId,
      gatewaySignature: input.gatewaySignature,
    });

    if (!signatureValid) {
      await paymentRepository.markFailed(adminClient, payment.id, 'Invalid payment signature');
      await communicationService.dispatchEvent({
        userId: actor.id,
        recipientEmail: actor.email,
        category: 'payment',
        type: 'payment_failed',
        title: 'Payment Verification Unsuccessful',
        message: `Your payment verification for order ${payment.gateway_order_id} could not be confirmed. You may retry payment safely from the Payments page.`,
        entityType: 'payment',
        entityId: payment.id,
        templateName: 'admin_announcement',
        templateData: {
          citizenName: actor.profile.full_name,
          title: 'Payment Verification Unsuccessful',
          message: `Verification failed for order ${payment.gateway_order_id}. No receipt was issued; please retry safely from the Payments page.`,
        },
        dedupeKey: `pay_fail_verify:${payment.id}:${input.gatewayPaymentId}`,
      });
      throw new BadRequestError(
        'Payment signature verification failed',
        'INVALID_PAYMENT_SIGNATURE',
      );
    }

    const assessmentBundle = await taxRepository.findAssessmentById(
      adminClient,
      payment.assessment_id,
    );
    if (!assessmentBundle) {
      throw new NotFoundError('Associated tax assessment not found');
    }

    const property = await propertyRepository.findById(
      adminClient,
      assessmentBundle.assessment.property_id,
    );

    const receiptNumber = `RCPT-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
    const receiptSnapshot = buildReceiptSnapshot({
      citizenName: actor.profile.full_name,
      citizenEmail: actor.email,
      propertyNumber: property?.property_number ?? 'N/A',
      propertyAddress: property
        ? `${property.address_line}, ${property.city} ${property.postal_code}`
        : 'N/A',
      assessmentNumber: assessmentBundle.assessment.assessment_number,
      financialYear: assessmentBundle.assessment.financial_year,
      payment,
    });

    const finalized = await paymentRepository.finalizeVerified(adminClient, {
      paymentId: payment.id,
      gatewayPaymentId: input.gatewayPaymentId,
      gatewaySignature: input.gatewaySignature,
      paymentMethod: input.paymentMethod ?? (payment.is_simulated ? 'simulated_demo' : 'razorpay'),
      receiptNumber,
      receiptSnapshot,
    });

    const [updatedPayment, receipt] = await Promise.all([
      paymentRepository.findById(adminClient, payment.id),
      receiptRepository.findById(adminClient, finalized.receipt_id),
    ]);

    if (!finalized.already_processed) {
      invalidateAnalyticsCache();
      await Promise.all([
        communicationService.dispatchEvent({
          userId: actor.id,
          recipientEmail: actor.email,
          category: 'payment',
          type: 'payment_verified',
          title: payment.is_simulated ? 'Simulated Payment Verified' : 'Payment Verified',
          message: `Payment of INR ${payment.amount.toFixed(2)} for ${assessmentBundle.assessment.assessment_number} has been verified.`,
          entityType: 'payment',
          entityId: payment.id,
          templateName: 'payment_confirmation',
          templateData: {
            citizenName: actor.profile.full_name,
            propertyNumber: property?.property_number ?? 'N/A',
            financialYear: assessmentBundle.assessment.financial_year,
            amount: `INR ${payment.amount.toFixed(2)}`,
            paymentReference: input.gatewayPaymentId,
          },
          dedupeKey: `pay_verified:${payment.id}`,
        }),
        communicationService.dispatchEvent({
          userId: actor.id,
          recipientEmail: actor.email,
          category: 'payment',
          type: 'receipt_generated',
          title: 'Payment Receipt Ready',
          message: `Receipt ${receiptNumber} is now available for download.`,
          entityType: 'receipt',
          entityId: finalized.receipt_id,
          templateName: 'receipt_available',
          templateData: {
            citizenName: actor.profile.full_name,
            propertyNumber: property?.property_number ?? 'N/A',
            financialYear: assessmentBundle.assessment.financial_year,
            amount: `INR ${payment.amount.toFixed(2)}`,
            receiptNumber,
            receiptId: finalized.receipt_id,
          },
          dedupeKey: `rcpt_ready:${finalized.receipt_id}`,
        }),
      ]);
    }

    return {
      payment: updatedPayment ?? payment,
      receipt,
      alreadyProcessed: finalized.already_processed,
    };
  },

  async handleWebhook(params: {
    rawBody: Buffer | string;
    signatureHeader?: string;
    eventIdHeader?: string;
    payload: RazorpayWebhookPayload;
  }) {
    const signatureOk = verifyRazorpayWebhookSignature(params.rawBody, params.signatureHeader);
    if (!signatureOk) {
      throw new BadRequestError('Invalid Razorpay webhook signature', 'INVALID_WEBHOOK_SIGNATURE');
    }

    const eventType = String(params.payload.event ?? 'unknown');
    const paymentEntity = params.payload.payload?.payment?.entity;
    const orderEntity = params.payload.payload?.order?.entity;
    const gatewayOrderId = paymentEntity?.order_id ?? orderEntity?.id ?? null;
    const gatewayPaymentId = paymentEntity?.id ?? null;

    const eventId =
      params.eventIdHeader?.trim() ||
      `hash_${createHash('sha256').update(params.rawBody).digest('hex').slice(0, 24)}`;

    const adminClient = getSupabaseAdminClient();
    const alreadySeen = await paymentRepository.findWebhookEvent(adminClient, eventId);
    if (alreadySeen) {
      return {
        acknowledged: true,
        duplicate: true,
        eventId,
        eventType,
      };
    }

    let outcome = 'ignored';

    if ((eventType === 'payment.captured' || eventType === 'order.paid') && gatewayOrderId) {
      const payment = await paymentRepository.findByGatewayOrderId(adminClient, gatewayOrderId);
      if (payment) {
        const expectedPaise = toPaise(payment.amount);
        const reportedPaise = Number(paymentEntity?.amount ?? orderEntity?.amount ?? expectedPaise);

        if (reportedPaise < expectedPaise) {
          await paymentRepository.markFailed(
            adminClient,
            payment.id,
            `Captured webhook amount (${reportedPaise} paise) is less than required (${expectedPaise} paise)`,
          );
          outcome = 'amount_mismatch_failed';
        } else {
          if (payment.status !== 'verified') {
            const [assessmentBundle, citizenProfile] = await Promise.all([
              taxRepository.findAssessmentById(adminClient, payment.assessment_id),
              profileRepository.findById(adminClient, payment.citizen_id),
            ]);
            if (assessmentBundle) {
              const property = await propertyRepository.findById(
                adminClient,
                assessmentBundle.assessment.property_id,
              );
              const receiptNumber = `RCPT-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
              const finalized = await paymentRepository.finalizeVerified(adminClient, {
                paymentId: payment.id,
                gatewayPaymentId: gatewayPaymentId ?? `WH_${payment.gateway_order_id}`,
                gatewaySignature: payment.gateway_signature ?? 'webhook_verified',
                paymentMethod: paymentEntity?.method ?? 'razorpay',
                receiptNumber,
                receiptSnapshot: buildReceiptSnapshot({
                  citizenName: citizenProfile?.full_name ?? 'Citizen',
                  citizenEmail: citizenProfile?.email ?? '',
                  propertyNumber: property?.property_number ?? 'N/A',
                  propertyAddress: property
                    ? `${property.address_line}, ${property.city} ${property.postal_code}`
                    : 'N/A',
                  assessmentNumber: assessmentBundle.assessment.assessment_number,
                  financialYear: assessmentBundle.assessment.financial_year,
                  payment,
                }),
              });

              if (!finalized.already_processed) {
                invalidateAnalyticsCache();
                await Promise.all([
                  communicationService.dispatchEvent({
                    userId: payment.citizen_id,
                    recipientEmail: citizenProfile?.email,
                    category: 'payment',
                    type: 'payment_verified',
                    title: 'Payment Confirmed via Gateway',
                    message: `Your payment of INR ${payment.amount.toFixed(2)} for ${assessmentBundle.assessment.assessment_number} is verified. Receipt ${receiptNumber} is ready.`,
                    entityType: 'payment',
                    entityId: payment.id,
                    templateName: 'payment_confirmation',
                    templateData: {
                      citizenName: citizenProfile?.full_name ?? 'Citizen',
                      propertyNumber: property?.property_number ?? 'N/A',
                      financialYear: assessmentBundle.assessment.financial_year,
                      amount: `INR ${payment.amount.toFixed(2)}`,
                      paymentReference: gatewayPaymentId ?? payment.gateway_order_id,
                    },
                    dedupeKey: `pay_verified:${payment.id}`,
                  }),
                  communicationService.dispatchEvent({
                    userId: payment.citizen_id,
                    recipientEmail: citizenProfile?.email,
                    category: 'payment',
                    type: 'receipt_generated',
                    title: 'Payment Receipt Ready',
                    message: `Receipt ${receiptNumber} is now available for download.`,
                    entityType: 'receipt',
                    entityId: finalized.receipt_id,
                    templateName: 'receipt_available',
                    templateData: {
                      citizenName: citizenProfile?.full_name ?? 'Citizen',
                      propertyNumber: property?.property_number ?? 'N/A',
                      financialYear: assessmentBundle.assessment.financial_year,
                      amount: `INR ${payment.amount.toFixed(2)}`,
                      receiptNumber,
                      receiptId: finalized.receipt_id,
                    },
                    dedupeKey: `rcpt_ready:${finalized.receipt_id}`,
                  }),
                ]);
              }
            }
          }
          await paymentRepository.markWebhookVerified(adminClient, payment.id);
          outcome = 'verified';
        }
      }
    } else if (eventType === 'payment.failed' && gatewayOrderId) {
      const payment = await paymentRepository.findByGatewayOrderId(adminClient, gatewayOrderId);
      if (payment && payment.status !== 'verified') {
        await paymentRepository.markFailed(
          adminClient,
          payment.id,
          paymentEntity?.error_description ?? 'Gateway payment failed',
        );
        await communicationService.dispatchEvent({
          userId: payment.citizen_id,
          category: 'payment',
          type: 'payment_failed',
          title: 'Payment Failed',
          message: `Your recent payment attempt (${payment.gateway_order_id}) did not complete. Please retry safely from the Payments page.`,
          entityType: 'payment',
          entityId: payment.id,
          templateName: 'admin_announcement',
          templateData: {
            title: 'Payment Attempt Unsuccessful',
            message: `Payment order ${payment.gateway_order_id} did not settle. No funds were captured on NIVARA; please retry from your dashboard.`,
          },
          dedupeKey: `pay_fail_wh:${payment.id}:${eventId}`,
        });
        outcome = 'marked_failed';
      }
    }

    await paymentRepository.recordWebhookEvent(adminClient, {
      event_id: eventId,
      event_type: eventType,
      gateway_order_id: gatewayOrderId,
      gateway_payment_id: gatewayPaymentId,
      payload: params.payload as Record<string, unknown>,
    });

    logger.info(
      { eventId, eventType, gatewayOrderId, outcome },
      'Processed verified Razorpay webhook event',
    );

    return {
      acknowledged: true,
      duplicate: false,
      eventId,
      eventType,
      outcome,
    };
  },

  async listCitizenPayments(
    actor: AuthenticatedUser,
    params: { page: number; limit: number },
  ) {
    // Authentication is enforced by the route and the repository keeps the
    // citizen filter. Use the server client here so dashboard reads do not
    // depend on authenticated-role grants being present in older deployments.
    return paymentRepository.listForCitizen(getSupabaseAdminClient(), actor.id, params);
  },

  async getPaymentDetails(_client: SupabaseClient, actor: AuthenticatedUser, paymentId: string) {
    const payment = await paymentRepository.findById(getSupabaseAdminClient(), paymentId);
    if (!payment) throw new NotFoundError('Payment not found');
    const isAdmin = actor.role === 'admin' || actor.role === 'super_admin';
    if (!isAdmin && payment.citizen_id !== actor.id) {
      throw new ForbiddenError('You are not authorized to view this payment');
    }
    return payment;
  },

  async getReceiptForPayment(_client: SupabaseClient, actor: AuthenticatedUser, paymentId: string) {
    const adminClient = getSupabaseAdminClient();
    const payment = await this.getPaymentDetails(adminClient, actor, paymentId);
    if (payment.status !== 'verified') {
      throw new BadRequestError(
        'Receipts are only available after payment verification',
        'PAYMENT_NOT_VERIFIED',
      );
    }
    const receipt = await receiptRepository.findByPaymentId(adminClient, payment.id);
    if (!receipt) throw new NotFoundError('Receipt not found');
    return receipt;
  },
};
