import { describe, expect, it } from "vitest";
import {
  accountingCsv,
  guardCsvCell,
  XERO_CSV_HEADERS,
} from "@/core/accounting/csv";

describe("accounting CSV", () => {
  it("uses the SPEC Xero headers exactly", () => {
    const csv = accountingCsv([]);
    expect(csv.split("\n")[0]).toBe(XERO_CSV_HEADERS.join(","));
  });

  it("exports quantity 1 and the job net as unit amount", () => {
    const csv = accountingCsv([
      {
        contactName: "Ada",
        emailAddress: "ada@example.com",
        invoiceNumber: "INV-26-00001",
        reference: "DH26-00001",
        invoiceDate: "2026-12-30",
        dueDate: "2026-12-30",
        description: "J1 Custom labels qty 100",
        quantity: 1,
        unitAmountMinor: 1220,
        accountCode: "200",
        taxType: "20% (VAT on Income)",
        currency: "GBP",
      },
    ]);
    expect(csv).toContain(",1,12.20,");
    expect(csv).toContain("qty 100");
  });

  it("guards formula injection", () => {
    expect(guardCsvCell("=1+1")).toBe("'=1+1");
    expect(guardCsvCell("+cmd")).toBe("'+cmd");
    expect(guardCsvCell("-2")).toBe("'-2");
    expect(guardCsvCell("@sum")).toBe("'@sum");
  });
});
