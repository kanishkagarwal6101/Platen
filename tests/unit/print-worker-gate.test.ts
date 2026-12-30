import { describe, expect, it } from "vitest";
import { canUnlockFiles } from "@/core/pipeline/unlock";
import { canDownloadProductionFiles } from "@/core/pipeline/download-gate";
import { nextPrintBatch } from "@/core/csv/batch";

describe("print worker and ZIP gate", () => {
  it("does not start production files from an unpaid or unapproved job", () => {
    expect(
      canUnlockFiles({
        latestProof: { version: 1, status: "pending", snapshotHash: "abc" },
        snapshotHashMatches: true,
        orderPaid: true,
      }),
    ).toBe(false);
    expect(
      canUnlockFiles({
        latestProof: { version: 1, status: "approved", snapshotHash: "abc" },
        snapshotHashMatches: true,
        orderPaid: false,
      }),
    ).toBe(false);
  });

  it("refuses a customer ZIP even after the gate opens", () => {
    const unlocked = canUnlockFiles({
      latestProof: { version: 1, status: "approved", snapshotHash: "abc" },
      snapshotHashMatches: true,
      orderPaid: true,
    });
    expect(unlocked).toBe(true);
    expect(
      canDownloadProductionFiles({
        isAdmin: false,
        filesUnlocked: unlocked,
        filesReady: true,
      }),
    ).toBe(false);
  });

  it("keeps each worker invocation inside a 25-row batch", () => {
    expect(nextPrintBatch(0, 500).count).toBe(25);
    expect(nextPrintBatch(25, 500).start).toBe(25);
  });
});
