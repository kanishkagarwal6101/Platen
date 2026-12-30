import "server-only";

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { formatMinor } from "@/core/money";

export type InvoicePdfData = {
  invoiceNumber: string;
  issuedAt: string;
  orderNumber: string;
  currency: string;
  businessName: string;
  businessLines: string[];
  vatNumber: string;
  customerName: string;
  billingLines: string[];
  paymentReference: string;
  vatRateBp: number;
  netMinor: number;
  vatMinor: number;
  grossMinor: number;
  lines: { description: string; netMinor: number }[];
};

export async function renderInvoicePdf(data: InvoicePdfData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.09, 0.1, 0.1);
  let y = 800;

  const write = (text: string, size: number, useBold = false) => {
    page.drawText(text, {
      x: 48,
      y,
      size,
      font: useBold ? bold : font,
      color: ink,
    });
    y -= size + 6;
  };

  write("TEST MODE: not a valid tax invoice", 12, true);
  y -= 8;
  write(data.businessName, 18, true);
  for (const line of data.businessLines) {
    write(line, 10);
  }
  write(`VAT ${data.vatNumber}`, 10);
  y -= 10;
  write(`Invoice ${data.invoiceNumber}`, 14, true);
  write(`Date ${data.issuedAt}`, 10);
  write(`Order ${data.orderNumber}`, 10);
  write(`Payment ${data.paymentReference}`, 10);
  y -= 8;
  write(data.customerName, 12, true);
  for (const line of data.billingLines) {
    write(line, 10);
  }
  y -= 10;
  for (const line of data.lines) {
    write(`${line.description}  ${formatMinor(line.netMinor, data.currency)}`, 10);
  }
  y -= 8;
  write(`Net ${formatMinor(data.netMinor, data.currency)}`, 11);
  write(
    `VAT ${data.vatRateBp / 100}% ${formatMinor(data.vatMinor, data.currency)}`,
    11,
  );
  write(`Gross ${formatMinor(data.grossMinor, data.currency)}`, 12, true);

  return doc.save();
}
