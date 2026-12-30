export type NotifyTemplate =
  | "order_paid"
  | "new_order"
  | "proof_ready"
  | "proof_approved"
  | "changes_requested"
  | "production_started"
  | "job_completed"
  | "print_run_failed";

export const NOTIFY_SUBJECTS: Record<NotifyTemplate, string> = {
  order_paid: "Your Digital Heroes order is paid",
  new_order: "New paid order",
  proof_ready: "A proof is ready for approval",
  proof_approved: "Proof approved",
  changes_requested: "A customer requested proof changes",
  production_started: "Production has started",
  job_completed: "Your job is complete",
  print_run_failed: "A print run failed",
};

export type NotifyEmailInput = {
  template: NotifyTemplate;
  text: string;
  actionHref?: string;
  actionLabel?: string;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * HTML + text for SPEC §12. Links open signed-in pages. Print-ready files are
 * never attached or linked.
 */
export function renderNotifyEmail(input: NotifyEmailInput): {
  subject: string;
  text: string;
  html: string;
} {
  const subject = NOTIFY_SUBJECTS[input.template];
  const action =
    input.actionHref && input.actionLabel
      ? `${input.actionLabel}: ${input.actionHref}`
      : "";
  const text = [input.text.trim(), action, "Digital Heroes — sign in to continue."]
    .filter((line) => line.length > 0)
    .join("\n\n");

  const paragraphs = input.text
    .trim()
    .split(/\n+/)
    .map(
      (line) =>
        `<p style="margin:0 0 12px;font-size:16px;line-height:1.5;color:#16191A;">${escapeHtml(line)}</p>`,
    )
    .join("");

  const button =
    input.actionHref && input.actionLabel
      ? `<p style="margin:20px 0 0;"><a href="${escapeHtml(input.actionHref)}" style="display:inline-block;background:#BF3608;color:#FFFFFF;text-decoration:none;padding:10px 16px;border-radius:3px;font-size:14px;">${escapeHtml(input.actionLabel)}</a></p>`
      : "";

  const html = `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:0;background:#EEF0EF;font-family:'IBM Plex Sans',Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF0EF;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:1px solid #16191A26;">
            <tr>
              <td style="padding:20px 24px;border-bottom:1px solid #16191A26;">
                <p style="margin:0;font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:#566063;">Digital Heroes</p>
                <h1 style="margin:8px 0 0;font-size:22px;font-weight:500;color:#16191A;">${escapeHtml(subject)}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;">
                ${paragraphs}
                ${button}
                <p style="margin:20px 0 0;font-size:13px;color:#566063;">This link opens a page that needs sign-in. Print-ready files stay in the production console.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}
