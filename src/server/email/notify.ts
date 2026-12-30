import "server-only";

import { getSiteUrl, getSmtpConfig } from "@/server/env";
import { createMailer } from "@/server/email/mailer";
import {
  renderNotifyEmail,
  type NotifyTemplate,
} from "@/server/email/templates";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export type { NotifyTemplate };

/**
 * SPEC §12: a failed email never fails the triggering action. Missing SMTP is
 * recorded in email_log with SMTP_NOT_CONFIGURED so the gap is visible.
 */
export async function queueEmail(args: {
  to: string;
  template: NotifyTemplate;
  dedupeKey: string;
  text: string;
  actionPath?: string;
  actionLabel?: string;
  orderId?: string;
  jobId?: string;
}): Promise<void> {
  try {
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

    const rendered = renderNotifyEmail({
      template: args.template,
      text: args.text,
      actionHref: args.actionPath ? signInLink(args.actionPath) : undefined,
      actionLabel: args.actionLabel ?? (args.actionPath ? "Sign in to continue" : undefined),
    });

    const result = await createMailer().send({
      to: args.to,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
    });

    await supabase
      .from("email_log")
      .update({
        status: result.ok ? "sent" : "failed",
        error: result.ok ? null : `${result.code}: ${result.message}`,
      })
      .eq("id", inserted.data.id);
  } catch {
    // SMTP, logging, or a missing mail table must not undo payment, proof, or pipeline work.
  }
}

export function signInLink(path: string): string {
  return `${getSiteUrl()}${path}`;
}

export function adminNotifyAddress(): string | undefined {
  return getSmtpConfig()?.adminNotifyEmail;
}
