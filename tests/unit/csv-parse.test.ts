import { describe, expect, it } from "vitest";
import { parseCsvBytes, parseCsvText } from "@/core/csv/parse";
import { CSV_MAX_BYTES, CSV_MAX_ROWS } from "@/core/csv/limits";
import { suggestColumnMapping, sampleCsv } from "@/core/csv/fields";
import { nextPrintBatch, printBatchCount } from "@/core/csv/batch";
import { contactSheetPicks } from "@/core/csv/contact-sheet";
import { canDownloadProductionFiles } from "@/core/pipeline/download-gate";
import { canUnlockFiles } from "@/core/pipeline/unlock";

describe("CSV parse SPEC §8.4", () => {
  it("keeps 007 as text and handles BOM, quotes, blank lines, and CRLF", () => {
    const csv = "\uFEFFnumber,name\r\n007,\"Alex, A\"\r\n\r\n1042,Sam\r\n";
    const parsed = parseCsvText(csv);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      return;
    }
    expect(parsed.headers).toEqual(["number", "name"]);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]?.number).toBe("007");
    expect(parsed.rows[0]?.name).toBe("Alex, A");
    expect(parsed.rows[1]?.number).toBe("1042");
  });

  it("refuses a file with no header row names", () => {
    const parsed = parseCsvText(",\n1042,Alex\n");
    expect(parsed.ok).toBe(false);
    if (parsed.ok) {
      return;
    }
    expect(parsed.code).toBe("CSV_NO_HEADER");
  });

  it("refuses 501 rows", () => {
    const lines = ["number,name"];
    for (let i = 1; i <= CSV_MAX_ROWS + 1; i += 1) {
      lines.push(`${i},Rider`);
    }
    const parsed = parseCsvText(lines.join("\n"));
    expect(parsed.ok).toBe(false);
    if (parsed.ok) {
      return;
    }
    expect(parsed.code).toBe("CSV_TOO_MANY_ROWS");
  });

  it("accepts 500 rows", () => {
    const lines = ["number,name"];
    for (let i = 1; i <= CSV_MAX_ROWS; i += 1) {
      lines.push(`${String(i).padStart(3, "0")},Rider`);
    }
    const parsed = parseCsvText(lines.join("\n"));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      return;
    }
    expect(parsed.rows).toHaveLength(500);
    expect(parsed.rows[0]?.number).toBe("001");
  });

  it("refuses a CSV larger than 1 MB", () => {
    const bytes = new Uint8Array(CSV_MAX_BYTES + 1);
    bytes.fill(65);
    const parsed = parseCsvBytes(bytes);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) {
      return;
    }
    expect(parsed.code).toBe("CSV_TOO_LARGE");
  });

  it("suggests columns by name and builds a sample that keeps 007", () => {
    expect(suggestColumnMapping(["Number", "Full Name"], ["number", "name"])).toEqual({
      number: "Number",
    });
    expect(sampleCsv(["number", "name"])).toContain("007");
  });
});

describe("print batching", () => {
  it("walks 500 rows in batches of 25", () => {
    expect(printBatchCount(500)).toBe(20);
    let done = 0;
    const sizes: number[] = [];
    while (done < 500) {
      const batch = nextPrintBatch(done, 500);
      sizes.push(batch.count);
      done += batch.count;
    }
    expect(sizes).toHaveLength(20);
    expect(sizes.every((count) => count === 25)).toBe(true);
    expect(nextPrintBatch(500, 500).done).toBe(true);
  });

  it("uses a short last batch", () => {
    expect(nextPrintBatch(490, 500)).toEqual({
      start: 490,
      end: 500,
      count: 10,
      done: false,
    });
  });
});

describe("contact sheet picks", () => {
  it("includes first, last, and the longest value in each field", () => {
    const picks = contactSheetPicks(
      [
        { rowNo: 1, values: { number: "7", name: "Al" } },
        { rowNo: 2, values: { number: "1042", name: "Alexandra" } },
        { rowNo: 3, values: { number: "9", name: "Sam" } },
      ],
      ["number", "name"],
    );
    expect(picks.map((pick) => pick.rowNo)).toEqual([1, 2, 3]);
  });
});

describe("production download gate", () => {
  it("lets an admin download only after approval, payment, and ready files", () => {
    expect(
      canDownloadProductionFiles({
        isAdmin: true,
        filesUnlocked: true,
        filesReady: true,
      }),
    ).toBe(true);
  });

  it("refuses a customer even when files are ready", () => {
    expect(
      canDownloadProductionFiles({
        isAdmin: false,
        filesUnlocked: true,
        filesReady: true,
      }),
    ).toBe(false);
  });

  it("refuses download before the approval and payment gate", () => {
    const unlocked = canUnlockFiles({
      latestProof: { version: 1, status: "approved", snapshotHash: "abc" },
      snapshotHashMatches: true,
      orderPaid: false,
    });
    expect(unlocked).toBe(false);
    expect(
      canDownloadProductionFiles({
        isAdmin: true,
        filesUnlocked: unlocked,
        filesReady: true,
      }),
    ).toBe(false);
    expect(
      canDownloadProductionFiles({
        isAdmin: true,
        filesUnlocked: true,
        filesReady: false,
      }),
    ).toBe(false);
  });
});
