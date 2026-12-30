import "server-only";

export type IntegrationStatus = {
  supabase: boolean;
  razorpay: boolean;
  smtp: boolean;
  internalSecret: boolean;
  cronSecret: boolean;
};

export function getSiteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";
}

export function getSupabasePublicConfig():
  | { url: string; publishableKey: string }
  | undefined {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) {
    return undefined;
  }
  return { url, publishableKey };
}

export function getSupabaseSecretKey(): string | undefined {
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  return key || undefined;
}

export function getRazorpayConfig():
  | { keyId: string; keySecret: string; webhookSecret: string | undefined }
  | undefined {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    return undefined;
  }
  return {
    keyId,
    keySecret,
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || undefined,
  };
}

export function getSmtpConfig():
  | {
      host: string;
      port: number;
      user: string | undefined;
      pass: string | undefined;
      from: string;
      adminNotifyEmail: string | undefined;
    }
  | undefined {
  const host = process.env.SMTP_HOST?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!host || !from) {
    return undefined;
  }
  const portRaw = process.env.SMTP_PORT?.trim();
  const port = portRaw ? Number.parseInt(portRaw, 10) : 587;
  if (!Number.isFinite(port) || port <= 0) {
    return undefined;
  }
  return {
    host,
    port,
    user: process.env.SMTP_USER?.trim() || undefined,
    pass: process.env.SMTP_PASS?.trim() || undefined,
    from,
    adminNotifyEmail: process.env.ADMIN_NOTIFY_EMAIL?.trim() || undefined,
  };
}

export function getInternalSecret(): string | undefined {
  return process.env.INTERNAL_SECRET?.trim() || undefined;
}

export function getCronSecret(): string | undefined {
  return process.env.CRON_SECRET?.trim() || undefined;
}

export function getIntegrationStatus(): IntegrationStatus {
  return {
    supabase: Boolean(getSupabasePublicConfig() && getSupabaseSecretKey()),
    razorpay: Boolean(getRazorpayConfig()),
    smtp: Boolean(getSmtpConfig()),
    internalSecret: Boolean(getInternalSecret()),
    cronSecret: Boolean(getCronSecret()),
  };
}
