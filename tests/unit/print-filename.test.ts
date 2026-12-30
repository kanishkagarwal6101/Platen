import { describe, expect, it } from "vitest";
import {
  csvRowSuffix,
  printFilename,
  printOutputLabel,
  productionObjectPath,
} from "@/core/naming/print-filename";

describe("print filenames SPEC §8.3", () => {
  it("builds OrderID_ProductType_Date_Output", () => {
    const approvalDate = new Date("2026-12-30T12:00:00Z");
    expect(
      printFilename({
        orderNumber: "DH26-00042",
        productCode: "RACE-NUMBERS",
        approvalDate,
        jobNo: 1,
        output: printOutputLabel({ jobNo: 1 }),
        extension: "pdf",
      }),
    ).toBe("DH26-00042_RACE-NUMBERS_20261230_J1-PRINT.pdf");
  });

  it("includes the CSV row and sanitised first mapped value", () => {
    expect(
      printOutputLabel({
        jobNo: 1,
        rowNo: 1,
        firstMappedValue: "1042",
      }),
    ).toBe("J1-ROW-0001-1042");
    expect(csvRowSuffix("A B/C*1042-EXTRA-LONG-VALUE")).toBe("ABC1042-EXTRA-LONG-V");
    expect(
      productionObjectPath(
        "DH26-00042",
        "DH26-00042_RACE-NUMBERS_20261230_J1-ROW-0001-1042.pdf",
      ),
    ).toBe(
      "DH26-00042/DH26-00042_RACE-NUMBERS_20261230_J1-ROW-0001-1042.pdf",
    );
  });
});
