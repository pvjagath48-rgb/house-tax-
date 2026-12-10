export type EmailTemplateName =
  | 'welcome'
  | 'email_verification'
  | 'password_reset'
  | 'property_registration'
  | 'property_approved'
  | 'property_rejected'
  | 'tax_assessment'
  | 'upcoming_tax_due'
  | 'overdue_tax_reminder'
  | 'payment_confirmation'
  | 'receipt_available'
  | 'admin_announcement';

export interface EmailTemplateDefinition {
  name: EmailTemplateName;
  label: string;
  category: 'account' | 'property' | 'assessment' | 'payment' | 'reminder' | 'system';
  description: string;
}

export const EMAIL_TEMPLATE_CATALOG: ReadonlyArray<EmailTemplateDefinition> = [
  {
    name: 'welcome',
    label: 'Welcome to NIVARA',
    category: 'account',
    description: 'Sent to newly registered citizens introducing the digital tax portal.',
  },
  {
    name: 'email_verification',
    label: 'Verify Your Email Address',
    category: 'account',
    description: 'Guides citizens to complete email confirmation for account activation.',
  },
  {
    name: 'password_reset',
    label: 'Password Reset Guidance',
    category: 'account',
    description: 'Security instructions when password recovery is initiated.',
  },
  {
    name: 'property_registration',
    label: 'Property Submission Confirmation',
    category: 'property',
    description: 'Confirms property registration details and pending review status.',
  },
  {
    name: 'property_approved',
    label: 'Property Verified & Approved',
    category: 'property',
    description: 'Confirms administrative approval with property number and next steps.',
  },
  {
    name: 'property_rejected',
    label: 'Property Verification Update (Action Needed)',
    category: 'property',
    description: 'Includes administrator rejection reason and correction instructions.',
  },
  {
    name: 'tax_assessment',
    label: 'Property Tax Assessment Generated',
    category: 'assessment',
    description: 'Notifies owner of financial year tax liability and due date.',
  },
  {
    name: 'upcoming_tax_due',
    label: 'Upcoming Tax Due Reminder',
    category: 'reminder',
    description: 'Scheduled notice ahead of assessment due date.',
  },
  {
    name: 'overdue_tax_reminder',
    label: 'Overdue Property Tax Reminder',
    category: 'reminder',
    description: 'Scheduled reminder for unpaid assessments past their due date.',
  },
  {
    name: 'payment_confirmation',
    label: 'Property Tax Payment Verified',
    category: 'payment',
    description: 'Confirms verified settlement details and transaction reference.',
  },
  {
    name: 'receipt_available',
    label: 'Digital Payment Receipt Ready',
    category: 'payment',
    description: 'Provides receipt number and direct link to download the PDF receipt.',
  },
  {
    name: 'admin_announcement',
    label: 'Municipal Platform Announcement',
    category: 'system',
    description: 'Authorized notice sent by municipal administration.',
  },
];

export function sanitizeHeaderText(input: string): string {
  return input.replace(/[\r\n]+/g, ' ').trim();
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeUrl(url: string, fallback: string): string {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return fallback;
}

function wrapNivaraLayout(params: {
  eyebrow: string;
  heading: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaUrl: string;
  appBaseUrl: string;
}): string {
  const safeCtaUrl = sanitizeUrl(params.ctaUrl, params.appBaseUrl);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#050706;color:#F5F7F5;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#050706;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#101714;border:1px solid rgba(255,255,255,0.1);border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background-color:#0B100E;padding:24px 28px;border-bottom:1px solid rgba(255,255,255,0.08);">
              <span style="display:inline-block;font-size:18px;font-weight:800;letter-spacing:0.16em;color:#F5F7F5;">NIVARA</span>
              <span style="display:block;margin-top:4px;font-size:11px;letter-spacing:0.06em;color:#00E58A;text-transform:uppercase;">Smarter Properties. Transparent Taxation. Digital Governance.</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.12em;color:#00E58A;text-transform:uppercase;">${escapeHtml(params.eyebrow)}</p>
              <h1 style="margin:0 0 16px 0;font-size:22px;line-height:1.3;font-weight:700;color:#F5F7F5;">${escapeHtml(params.heading)}</h1>
              <div style="font-size:14px;line-height:1.65;color:#C9D1CD;">
                ${params.bodyHtml}
              </div>
              <div style="margin-top:26px;">
                <a href="${escapeHtml(safeCtaUrl)}" style="display:inline-block;padding:12px 24px;background-color:#00E58A;color:#050706;font-size:13px;font-weight:700;text-decoration:none;border-radius:8px;">
                  ${escapeHtml(params.ctaLabel)}
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#0B100E;padding:18px 28px;border-top:1px solid rgba(255,255,255,0.08);font-size:11px;line-height:1.6;color:#929B96;">
              <p style="margin:0;">NIVARA is an independent digital property tax management platform. Communications do not claim official municipal government endorsement.</p>
              <p style="margin:6px 0 0 0;">Manage your email notification settings anytime from your Citizen Profile.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export function renderEmailTemplate(
  templateName: EmailTemplateName,
  data: Record<string, unknown>,
  appBaseUrl = 'http://localhost:5173',
): RenderedEmail {
  const citizenName = escapeHtml(data.citizenName ?? 'Citizen');
  const propertyNumber = escapeHtml(data.propertyNumber ?? 'Pending Assignment');
  const assessmentNumber = escapeHtml(data.assessmentNumber ?? 'N/A');
  const financialYear = escapeHtml(data.financialYear ?? 'Current FY');
  const amount = escapeHtml(data.amount ?? 'INR 0.00');
  const dueDate = escapeHtml(data.dueDate ?? 'See dashboard');
  const reason = escapeHtml(
    data.reason ?? 'Supporting documentation or property details require correction.',
  );
  const reference = escapeHtml(data.paymentReference ?? 'N/A');
  const receiptNumber = escapeHtml(data.receiptNumber ?? 'N/A');
  const announcementTitle = String(data.title ?? 'Municipal Platform Update');
  const announcementBody = escapeHtml(data.message ?? '');

  const build = (
    subject: string,
    eyebrow: string,
    heading: string,
    bodyHtml: string,
    text: string,
    ctaLabel: string,
    ctaPath: string,
  ): RenderedEmail => ({
    subject: sanitizeHeaderText(subject),
    html: wrapNivaraLayout({
      eyebrow,
      heading,
      bodyHtml,
      ctaLabel,
      ctaUrl: `${appBaseUrl.replace(/\/$/, '')}${ctaPath}`,
      appBaseUrl,
    }),
    text,
  });

  switch (templateName) {
    case 'welcome':
      return build(
        'Welcome to NIVARA — Digital Property Tax Platform',
        'Citizen Account Active',
        `Welcome to NIVARA, ${String(data.citizenName ?? 'Citizen')}`,
        `<p>Hello ${citizenName},</p><p>Your citizen portal account on NIVARA is ready. Register your properties, review server-verified tax assessments, pay dues securely online, and download digital receipts anytime.</p>`,
        `Welcome to NIVARA, ${String(data.citizenName ?? 'Citizen')}. Access your portal at ${appBaseUrl}/dashboard`,
        'Open Citizen Dashboard',
        '/dashboard',
      );

    case 'email_verification':
      return build(
        'NIVARA — Confirm Your Email Address',
        'Account Security',
        'Verify your email address',
        `<p>Hello ${citizenName},</p><p>Please check your inbox for the Supabase authentication verification link to activate citizen sign-in. Never share verification links or credentials with anyone.</p>`,
        `Hello ${String(data.citizenName ?? 'Citizen')}, complete your email verification from your inbox before signing in at ${appBaseUrl}/login.`,
        'Go to Citizen Login',
        '/login',
      );

    case 'password_reset':
      return build(
        'NIVARA — Password Recovery Initiated',
        'Account Security',
        'Password reset guidance',
        `<p>Hello ${citizenName},</p><p>A password recovery request was submitted for your NIVARA account. Use the official recovery link sent separately to set a new strong password. If you did not request this, no changes are needed.</p>`,
        `Password recovery was initiated for your NIVARA account. Complete reset via your recovery link or sign in at ${appBaseUrl}/login.`,
        'Return to Login',
        '/login',
      );

    case 'property_registration':
      return build(
        `NIVARA — Property ${String(data.propertyNumber ?? '')} Submitted`,
        'Property Registry',
        'Property submission received',
        `<p>Hello ${citizenName},</p><p>Your property <strong>${propertyNumber}</strong> has been recorded and queued for municipal verification. Properties remain unverified until reviewed by an authorized administrator.</p>`,
        `Property ${String(data.propertyNumber ?? '')} submitted and pending administrative verification.`,
        'Track Verification Status',
        data.propertyId ? `/properties/${String(data.propertyId)}` : '/properties',
      );

    case 'property_approved':
      return build(
        `NIVARA — Property ${String(data.propertyNumber ?? '')} Approved`,
        'Verification Approved',
        'Property verified and approved',
        `<p>Hello ${citizenName},</p><p>Your property <strong>${propertyNumber}</strong> has passed municipal document verification and is now <strong>Approved</strong>. Annual property tax assessments will appear automatically on your dashboard once issued.</p>`,
        `Your property ${String(data.propertyNumber ?? '')} is now verified and approved. View details at ${appBaseUrl}/properties`,
        'View Property Details',
        data.propertyId ? `/properties/${String(data.propertyId)}` : '/properties',
      );

    case 'property_rejected':
      return build(
        `NIVARA — Verification Update for ${String(data.propertyNumber ?? '')}`,
        'Action Required',
        'Property submission requires revision',
        `<p>Hello ${citizenName},</p><p>Property submission <strong>${propertyNumber}</strong> was not approved during verification.</p><div style="margin:14px 0;padding:14px;background-color:#151D19;border-left:3px solid #FF5C5C;color:#F5F7F5;"><strong>Reviewer Reason:</strong> ${reason}</div><p>Open your property record to review submitted details and upload corrected documentation.</p>`,
        `Property ${String(data.propertyNumber ?? '')} was rejected. Reason: ${String(data.reason ?? '')}`,
        'Review & Update Property',
        data.propertyId ? `/properties/${String(data.propertyId)}` : '/properties',
      );

    case 'tax_assessment':
      return build(
        `NIVARA — Tax Assessment ${String(data.assessmentNumber ?? '')} Generated`,
        `Financial Year ${String(data.financialYear ?? '')}`,
        'New tax assessment available',
        `<p>Hello ${citizenName},</p><p>A new property tax assessment has been issued using approved municipal calculation rules:</p><ul style="padding-left:18px;"><li><strong>Property Number:</strong> ${propertyNumber}</li><li><strong>Assessment #:</strong> ${assessmentNumber}</li><li><strong>Financial Year:</strong> ${financialYear}</li><li><strong>Total Payable:</strong> ${amount}</li><li><strong>Due Date:</strong> ${dueDate}</li></ul>`,
        `Tax assessment ${String(data.assessmentNumber ?? '')} for ${String(data.propertyNumber ?? '')} (FY ${String(data.financialYear ?? '')}): ${String(data.amount ?? '')}, due ${String(data.dueDate ?? '')}.`,
        'View Assessment Breakdown',
        data.assessmentId ? `/assessments/${String(data.assessmentId)}` : '/assessments',
      );

    case 'upcoming_tax_due':
      return build(
        `NIVARA — Upcoming Tax Due on ${String(data.dueDate ?? '')}`,
        'Scheduled Payment Reminder',
        'Upcoming property tax due date',
        `<p>Hello ${citizenName},</p><p>This is an automated reminder that property tax dues for <strong>${propertyNumber}</strong> (FY ${financialYear}) are due on <strong>${dueDate}</strong>.</p><p><strong>Outstanding Balance:</strong> ${amount}</p>`,
        `Upcoming tax due for ${String(data.propertyNumber ?? '')} (FY ${String(data.financialYear ?? '')}): ${String(data.amount ?? '')} due on ${String(data.dueDate ?? '')}.`,
        'Pay Safely Online',
        '/payments',
      );

    case 'overdue_tax_reminder':
      return build(
        `NIVARA — Overdue Tax Reminder (${String(data.propertyNumber ?? '')})`,
        'Overdue Assessment',
        'Outstanding property tax past due date',
        `<p>Hello ${citizenName},</p><p>Your property tax assessment <strong>${assessmentNumber}</strong> for <strong>${propertyNumber}</strong> (FY ${financialYear}) is past its due date of <strong>${dueDate}</strong>.</p><p><strong>Remaining Balance:</strong> ${amount}</p>`,
        `Overdue reminder: ${String(data.assessmentNumber ?? '')} for ${String(data.propertyNumber ?? '')} has ${String(data.amount ?? '')} outstanding past ${String(data.dueDate ?? '')}.`,
        'Review & Settle Balance',
        '/payments',
      );

    case 'payment_confirmation':
      return build(
        `NIVARA — Verified Payment Confirmation (${String(data.amount ?? '')})`,
        'Verified Settlement',
        'Payment successfully verified',
        `<p>Hello ${citizenName},</p><p>We have received and cryptographically verified your property tax payment:</p><ul style="padding-left:18px;"><li><strong>Property Number:</strong> ${propertyNumber}</li><li><strong>Financial Year:</strong> ${financialYear}</li><li><strong>Amount Paid:</strong> ${amount}</li><li><strong>Transaction Ref:</strong> ${reference}</li><li><strong>Receipt Status:</strong> Digital PDF receipt generated</li></ul>`,
        `Payment of ${String(data.amount ?? '')} for ${String(data.propertyNumber ?? '')} (FY ${String(data.financialYear ?? '')}) verified. Reference: ${String(data.paymentReference ?? '')}.`,
        'View Payment History',
        '/payments/history',
      );

    case 'receipt_available':
      return build(
        `NIVARA — Digital Receipt ${String(data.receiptNumber ?? '')} Ready`,
        'Digital Receipt',
        'Your NIVARA payment receipt is ready',
        `<p>Hello ${citizenName},</p><p>Receipt <strong>${receiptNumber}</strong> for property <strong>${propertyNumber}</strong> (FY ${financialYear}, ${amount}) has been generated from your verified transaction record.</p>`,
        `Receipt ${String(data.receiptNumber ?? '')} is ready for download at ${appBaseUrl}/receipts`,
        'Download PDF Receipt',
        data.receiptId ? `/receipts/${String(data.receiptId)}` : '/receipts',
      );

    case 'admin_announcement':
      return build(
        `NIVARA Notice — ${announcementTitle}`,
        'Municipal Communication',
        announcementTitle,
        `<p>Hello ${citizenName},</p><p>${announcementBody}</p>`,
        `${announcementTitle}: ${String(data.message ?? '')}`,
        'View Notification Center',
        '/notifications',
      );
  }
}
