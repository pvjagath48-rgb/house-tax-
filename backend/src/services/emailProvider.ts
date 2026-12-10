import { randomUUID } from 'node:crypto';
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
  provider: 'custom' | 'disabled';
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
        provider: 'disabled',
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
            provider: 'custom',
            errorCategory: classified.category,
            errorMessage: msg,
            permanentFailure: classified.permanent,
          };
        }
        return {
          success: true,
          provider: 'custom',
          providerReference: res.id ?? `mock_msg_${randomUUID().slice(0, 12)}`,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Email transport failure';
        const classified = classifyProviderError(msg);
        return {
          success: false,
          provider: 'custom',
          errorCategory: classified.category,
          errorMessage: msg,
          permanentFailure: classified.permanent,
        };
      }
    }

    logger.info(
      { mode: status.mode, subject: cleanSubject },
      'Transactional notification email is disabled; notification remains available in-app',
    );
    return {
      success: false,
      provider: 'disabled',
      errorCategory: 'provider_unavailable',
      errorMessage: 'Outbound email delivery is disabled',
      permanentFailure: true,
    };
  },
};
