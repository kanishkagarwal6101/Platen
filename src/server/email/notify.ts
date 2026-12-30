import "server-only";

import { getSiteUrl, getSmtpConfig } from "@/server/env";
import { createMailer } from "@/server/email/mailer";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export type NotifyTemplate =
  | "order_paid"
  | "new_order"
  | "proof_ready"
  | "proof_approved"
  | "changes_requested"
  | "production_started"
  | "job_completed"
  | "print_run_failed";

const SUBJECTS: Record<NotifyTemplate, string> = {
  order_paid: "Your Digital Heroes order is paid",
  new_order: "New paid order",
  proof_ready: "A proof is ready for approval",
  proof_approved: "Proof approved",
  changes_requested: "A customer requested proof changes",
  production_started: "Production has started",
  job_completed: "Your job is complete",
  print_run_failed: "A print run failed",
};

/**
 * SPEC §12: a failed email never fails the triggering action. Missing SMTP is
 * recorded in email_log with SMTP_NOT_CONFIGURED so the gap is visible.
 */
export async function queueEmail(args: {
  to: string;
  template: NotifyTemplate;
  dedupeKey: string;
  text: string;
  orderId?: string;
  jobId?: string;
}): Promise<void> {
  const supabase = createServiceSupabase();
  const existing = await supabase
    .from("email_log")
    .select("id")
    .eq("dedupe_key", args.dedupeKey)
    .maybeSingle();
  if (existing.data) {
    return;
  }

  const inserted = await supabase
    .from("email_log")
    .insert({
      to_email: args.to,
      template: args.template,
      order_id: args.orderId ?? null,
      job_id: args.jobId ?? null,
      dedupe_key: args.dedupeKey,
      status: "queued",
    })
    .select("id")
    .maybeSingle();
  if (inserted.error || !inserted.data) {
    return;
  }

  const result = await createMailer().send({
    to: args.to,
    subject: SUBJECTS[args.template],
    text: args.text,
  });

  await supabase
    .from("email_log")
    .update({
      status: result.ok ? "sent" : "failed",
      error: result.ok ? null : `${result.code}: ${result.message}`,
    })
    .eq("id", inserted.data.id);
}

export function signInLink(path: string): string {
  return `${getSiteUrl()}${path}`;
}

export function adminNotifyAddress(): string | undefined {
  return getSmtpConfig()?.adminNotifyEmail;
}
