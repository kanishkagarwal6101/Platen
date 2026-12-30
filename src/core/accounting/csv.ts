/** SPEC §9.5. Headers must match the spec list exactly. */
export const XERO_CSV_HEADERS = [
  "ContactName",
  "EmailAddress",
  "InvoiceNumber",
  "Reference",
  "InvoiceDate",
  "DueDate",
  "Description",
  "Quantity",
  "UnitAmount",
  "AccountCode",
  "TaxType",
  "Currency",
] as const;

export type AccountingLine = {
  contactName: string;
  emailAddress: string;
  invoiceNumber: string;
  reference: string;
  invoiceDate: string;
  dueDate: string;
  description: string;
  quantity: 1;
  unitAmountMinor: number;
  accountCode: string;
  taxType: string;
  currency: string;
};

/** Prefix spreadsheet formula triggers so a CSV cell cannot execute. */
export function guardCsvCell(value: string): string {
  if (/^[=+\-@]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

export function formatMinorAmount(amountMinor: number): string {
  if (!Number.isInteger(amountMinor)) {
    throw new Error("unit amount must be integer minor units");
  }
  const sign = amountMinor < 0 ? "-" : "";
  const absolute = Math.abs(amountMinor);
  const major = Math.floor(absolute / 100);
  const minor = absolute % 100;
  return `${sign}${major}.${minor.toString().padStart(2, "0")}`;
}

function csvEscape(value: string): string {
  const guarded = guardCsvCell(value);
  if (/[",\n\r]/.test(guarded)) {
    return `"${guarded.replaceAll('"', '""')}"`;
  }
  return guarded;
}

export function accountingCsv(lines: readonly AccountingLine[]): string {
  const rows = [
    XERO_CSV_HEADERS.join(","),
    ...lines.map((line) =>
      [
        csvEscape(line.contactName),
        csvEscape(line.emailAddress),
        csvEscape(line.invoiceNumber),
        csvEscape(line.reference),
        csvEscape(line.invoiceDate),
        csvEscape(line.dueDate),
        csvEscape(line.description),
        String(line.quantity),
        formatMinorAmount(line.unitAmountMinor),
        csvEscape(line.accountCode),
        csvEscape(line.taxType),
        csvEscape(line.currency),
      ].join(","),
    ),
  ];
  return `${rows.join("\n")}\n`;
}
