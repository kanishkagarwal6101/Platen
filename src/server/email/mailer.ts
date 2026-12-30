import "server-only";

import nodemailer from "nodemailer";
import { getSmtpConfig } from "@/server/env";
import { IntegrationNotConfiguredError } from "@/server/http/errors";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export type MailSendResult =
  | { ok: true; messageId: string }
  | { ok: false; code: string; message: string };

export type Mailer = {
  send(message: MailMessage): Promise<MailSendResult>;
};

export function createMailer(): Mailer {
  return {
    async send(message: MailMessage): Promise<MailSendResult> {
      const smtp = getSmtpConfig();
      if (!smtp) {
        return {
          ok: false,
          code: "SMTP_NOT_CONFIGURED",
          message:
            "SMTP is not configured. Add SMTP_HOST, SMTP_PORT, and EMAIL_FROM. Mail is not simulated.",
        };
      }

      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.port === 465,
        auth:
          smtp.user && smtp.pass
            ? { user: smtp.user, pass: smtp.pass }
            : undefined,
      });

      try {
        const info = await transporter.sendMail({
          from: smtp.from,
          to: message.to,
          subject: message.subject,
          text: message.text,
          html: message.html,
        });
        return { ok: true, messageId: info.messageId };
      } catch (error) {
        const text =
          error instanceof Error ? error.message : "SMTP send failed";
        return { ok: false, code: "SMTP_SEND_FAILED", message: text };
      }
    },
  };
}

export function requireMailer(): Mailer {
  if (!getSmtpConfig()) {
    throw new IntegrationNotConfiguredError(
      "SMTP_NOT_CONFIGURED",
      "SMTP is not configured. Mail is not simulated.",
    );
  }
  return createMailer();
}
