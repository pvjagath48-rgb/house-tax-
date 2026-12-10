import { randomUUID } from 'node:crypto';
import { Resend } from 'resend';
import { env, getEmailConfigStatus } from '../config/env.js';
import { logger } from '../config/logger.js';
import { sanitizeHeaderText } from './emailTemplates.js';

export interface EmailSendInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailSendResult {
  success: boolean;
  provider: 'resend' | 'dev_log';
  providerReference?: string;
  errorCategory?: 'provider_unavailable' | 'rate_limited' | 'invalid_recipient' | 'unknown';
  errorMessage?: string;
  permanentFailure?: boolean;
}

export interface EmailTransportClient {
  send(params: { from: string; to: string; subject: string; html: string; text: string }): Promise<{
    id?: string;
    error?: { message?: string; statusCode?: number; name?: string } | null;
  }>;
}

let customEmailTransport: EmailTransportClient | null = null;

export function setEmailProviderClient(client: EmailTransportClient): void {
  customEmailTransport = client;
}

export function resetEmailProviderClient(): void {
  customEmailTransport = null;
}

function classifyProviderError(
  message: string,
  statusCode?: number,
): {
  category: 'provider_unavailable' | 'rate_limited' | 'invalid_recipient' | 'unknown';
  permanent: boolean;
} {
  const lower = message.toLowerCase();
  if (
    statusCode === 422 ||
    lower.includes('invalid email') ||
    lower.includes('invalid recipient') ||
    lower.includes('validation_error')
  ) {
    return { category: 'invalid_recipient', permanent: true };
  }
  if (statusCode === 429 || lower.includes('rate limit')) {
    return { category: 'rate_limited', permanent: false };
  }
  if (
    (statusCode !== undefined && statusCode >= 500) ||
    lower.includes('network') ||
    lower.includes('timeout')
  ) {
    return { category: 'provider_unavailable', permanent: false };
  }
  return { category: 'unknown', permanent: false };
}

export const emailProvider = {
  async sendEmail(input: EmailSendInput): Promise<EmailSendResult> {
    const cleanEmail = sanitizeHeaderText(input.to);
    const cleanSubject = sanitizeHeaderText(input.subject);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return {
        success: false,
        provider: 'resend',
        errorCategory: 'invalid_recipient',
        errorMessage: 'Recipient email address format is invalid',
        permanentFailure: true,
      };
    }

    const status = getEmailConfigStatus(env);

    // Custom test transport overrides live/dev branch for deterministic automated testing
    if (customEmailTransport) {
      try {
        const res = await customEmailTransport.send({
          from: status.fromAddress,
          to: cleanEmail,
          subject: cleanSubject,
          html: input.html,
          text: input.text,
        });
        if (res.error) {
          const msg = res.error.message ?? 'Email delivery failed';
          const classified = classifyProviderError(msg, res.error.statusCode);
          return {
            success: false,
            provider: 'resend',
            errorCategory: classified.category,
            errorMessage: msg,
            permanentFailure: classified.permanent,
          };
        }
        return {
          success: true,
          provider: 'resend',
          providerReference: res.id ?? `mock_msg_${randomUUID().slice(0, 12)}`,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Email transport failure';
        const classified = classifyProviderError(msg);
        return {
          success: false,
          provider: 'resend',
          errorCategory: classified.category,
          errorMessage: msg,
          permanentFailure: classified.permanent,
        };
      }
    }

    // In development or without Resend API key, log safely without sending external emails
    if (!status.liveDeliveryActive || !env.RESEND_API_KEY) {
      logger.info(
        {
          mode: status.mode,
          subject: cleanSubject,
          recipientDomain: cleanEmail.split('@')[1] ?? 'unknown',
        },
        'Recorded email notification in development/non-live mode',
      );
      return {
        success: true,
        provider: 'dev_log',
        providerReference: `dev_${randomUUID().slice(0, 12)}`,
      };
    }

    try {
      const resend = new Resend(env.RESEND_API_KEY);
      const { data, error } = await resend.emails.send({
        from: status.fromAddress,
        to: cleanEmail,
        subject: cleanSubject,
        html: input.html,
        text: input.text,
      });

      if (error) {
        const statusCode =
          typeof (error as { statusCode?: unknown }).statusCode === 'number'
            ? (error as { statusCode: number }).statusCode
            : undefined;
        const classified = classifyProviderError(error.message ?? 'Resend error', statusCode);
        return {
          success: false,
          provider: 'resend',
          errorCategory: classified.category,
          errorMessage: error.message ?? 'Resend API rejected email delivery',
          permanentFailure: classified.permanent,
        };
      }

      return {
        success: true,
        provider: 'resend',
        providerReference: data?.id ?? `resend_${randomUUID().slice(0, 12)}`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Resend client exception';
      const classified = classifyProviderError(msg);
      return {
        success: false,
        provider: 'resend',
        errorCategory: classified.category,
        errorMessage: msg,
        permanentFailure: classified.permanent,
      };
    }
  },
};
