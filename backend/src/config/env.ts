import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const optionalNonEmptyUrl = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value === '' ? undefined : value))
  .pipe(z.string().url().optional());

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value === '' ? undefined : value));

const booleanString = (defaultVal: boolean) =>
  z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val === '') return defaultVal;
      return val.toLowerCase() === 'true';
    });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  FRONTEND_URL: z.string().trim().min(1).default('http://localhost:5173'),
  SUPABASE_URL: optionalNonEmptyUrl,
  SUPABASE_ANON_KEY: optionalString,
  SUPABASE_SERVICE_ROLE_KEY: optionalString,
  RAZORPAY_KEY_ID: optionalString,
  RAZORPAY_KEY_SECRET: optionalString,
  RAZORPAY_WEBHOOK_SECRET: optionalString,
  RAZORPAY_MODE: z.enum(['test', 'live']).default('test'),
  APP_BASE_URL: optionalNonEmptyUrl,
  UPI_QR_ASSET_URL: z.string().trim().min(1).default('/assets/upi-payment-qr.png'),
  CRON_SECRET: optionalString,
  CRON_ENABLED: booleanString(process.env.NODE_ENV !== 'test'),
  TAX_REMINDER_UPCOMING_DAYS: z.coerce.number().int().min(1).max(60).default(7),
  NOTIFICATION_RETENTION_DAYS: z.coerce.number().int().min(7).max(365).default(90),
  ENABLE_SIMULATED_PAYMENTS: booleanString(process.env.NODE_ENV !== 'production'),
  ENABLE_SWAGGER: booleanString(process.env.NODE_ENV !== 'production'),
  SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(900).default(120),
  APP_TIMEZONE: z.string().trim().min(1).default('Asia/Kolkata'),
  FINANCIAL_YEAR_START_MONTH: z.coerce.number().int().min(1).max(12).default(4),
  FINANCIAL_YEAR_START_DAY: z.coerce.number().int().min(1).max(28).default(1),
  REPORT_RETENTION_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  REPORT_MAX_ROWS: z.coerce.number().int().min(100).max(50000).default(5000),
  REPORT_STORAGE_BUCKET: z.string().trim().min(1).default('admin-reports'),
  AGEING_BUCKET_1_MAX_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  AGEING_BUCKET_2_MAX_DAYS: z.coerce.number().int().min(2).max(730).default(60),
  AGEING_BUCKET_3_MAX_DAYS: z.coerce.number().int().min(3).max(1095).default(90),
});

export type EnvConfig = z.infer<typeof envSchema>;

export interface RazorpayConfigStatus {
  configured: boolean;
  webhookConfigured: boolean;
  mode: 'test' | 'live';
  warnings: string[];
}

export function getRazorpayConfigStatus(config: EnvConfig = env): RazorpayConfigStatus {
  const warnings: string[] = [];
  const hasKeys = Boolean(config.RAZORPAY_KEY_ID && config.RAZORPAY_KEY_SECRET);
  const webhookConfigured = Boolean(config.RAZORPAY_WEBHOOK_SECRET);

  if (!hasKeys) {
    warnings.push(
      'RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is missing; Razorpay Checkout gateway payments are disabled until configured.',
    );
  } else if (config.RAZORPAY_MODE === 'test' && config.RAZORPAY_KEY_ID?.startsWith('rzp_live_')) {
    warnings.push(
      'RAZORPAY_KEY_ID uses a live prefix while RAZORPAY_MODE is set to test; live keys will be rejected in test mode.',
    );
  } else if (config.RAZORPAY_MODE === 'live' && !config.RAZORPAY_KEY_ID?.startsWith('rzp_live_')) {
    warnings.push(
      'RAZORPAY_MODE is set to live without an rzp_live_ key prefix; live gateway transactions will remain blocked.',
    );
  }

  if (!webhookConfigured) {
    warnings.push(
      'RAZORPAY_WEBHOOK_SECRET is missing; incoming Razorpay webhooks will be rejected until configured.',
    );
  }

  const keyModeValid =
    hasKeys &&
    ((config.RAZORPAY_MODE === 'test' && !config.RAZORPAY_KEY_ID!.startsWith('rzp_live_')) ||
      (config.RAZORPAY_MODE === 'live' && config.RAZORPAY_KEY_ID!.startsWith('rzp_live_')));

  return {
    configured: keyModeValid,
    webhookConfigured,
    mode: config.RAZORPAY_MODE,
    warnings,
  };
}

export interface EmailConfigStatus {
  configured: boolean;
  emailEnabled: boolean;
  liveDeliveryActive: boolean;
  mode: 'disabled';
  fromAddress: string;
  appBaseUrl: string;
  warnings: string[];
}

export function getEmailConfigStatus(config: EnvConfig = env): EmailConfigStatus {
  return {
    configured: false,
    emailEnabled: false,
    liveDeliveryActive: false,
    mode: 'disabled',
    fromAddress: 'NIVARA Notifications <notifications@nivara.local>',
    appBaseUrl: config.APP_BASE_URL ?? 'http://localhost:5173',
    warnings: ['Outbound email delivery is disabled. In-app notifications remain active.'],
  };
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): EnvConfig {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return parsed.data;
}

export const env = loadEnv();
