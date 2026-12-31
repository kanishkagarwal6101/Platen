import { describe, expect, it } from "vitest";
import { canUnlockFiles, reusableProof } from "@/core/pipeline/unlock";
import { canPayForJob } from "@/core/pipeline/checkout-gate";
import { canonicalJson } from "@/core/proofs/canonical";
import { snapshotHash, hashesMatch } from "@/server/proofs/hash";

describe("approval gate", () => {
  const snapshot = {
    schema: 1,
    artworkSource: "designer",
    design: { schema: 1, trim: { w: 50, h: 50 } },
    config: { widthMm: 50 },
    print: { bleedMm: 2 },
    assetHashes: [],
    csvRows: null,
    upload: null,
  };

  it("hashes canonical JSON so key order does not matter", () => {
    const left = snapshotHash({ b: 1, a: 2 });
    const right = snapshotHash({ a: 2, b: 1 });
    expect(left).toBe(right);
    expect(canonicalJson({ b: 1, a: 2 })).toBe('{"a":2,"b":1}');
  });

  it("reuses the current version when the artwork has not changed", () => {
    const v1 = { version: 1, status: "pending", snapshot_hash: "same" };
    expect(reusableProof([v1], "same")).toBe(v1);
    expect(reusableProof([{ ...v1, status: "approved" }], "same")?.version).toBe(1);
  });

  it("needs a new version when artwork changed, changes were requested, or it was reopened", () => {
    const v1 = { version: 1, status: "approved", snapshot_hash: "old" };
    expect(reusableProof([], "old")).toBeNull();
    expect(reusableProof([v1], "new")).toBeNull();
    expect(reusableProof([{ ...v1, status: "changes_requested" }], "old")).toBeNull();
    expect(reusableProof([{ ...v1, status: "superseded" }], "old")).toBeNull();
    // An older match never outranks a newer version.
    expect(
      reusableProof([v1, { version: 2, status: "pending", snapshot_hash: "new" }], "old"),
    ).toBeNull();
  });

  it("refuses files at every step before approval and payment", () => {
    const hash = snapshotHash(snapshot);
    expect(
      canUnlockFiles({
        latestProof: { version: 1, status: "pending", snapshotHash: hash },
        snapshotHashMatches: true,
        orderPaid: false,
      }),
    ).toBe(false);
    expect(
      canUnlockFiles({
        latestProof: { version: 1, status: "pending", snapshotHash: hash },
        snapshotHashMatches: true,
        orderPaid: true,
      }),
    ).toBe(false);
    expect(
      canUnlockFiles({
        latestProof: { version: 2, status: "approved", snapshotHash: hash },
        snapshotHashMatches: true,
        orderPaid: false,
      }),
    ).toBe(false);
  });

  it("unlocks only when the latest proof is approved, the hash matches, and the order is paid", () => {
    const hash = snapshotHash(snapshot);
    expect(hashesMatch(hash, snapshot)).toBe(true);
    expect(
      canUnlockFiles({
        latestProof: { version: 2, status: "approved", snapshotHash: hash },
        snapshotHashMatches: true,
        orderPaid: true,
      }),
    ).toBe(true);
    expect(
      canUnlockFiles({
        latestProof: { version: 2, status: "approved", snapshotHash: hash },
        snapshotHashMatches: false,
        orderPaid: true,
      }),
    ).toBe(false);
  });

  it("does not treat a working-design hash as the approved snapshot", () => {
    const approved = snapshotHash(snapshot);
    const working = snapshotHash({ ...snapshot, design: { schema: 1, trim: { w: 60, h: 50 } } });
    expect(approved).not.toBe(working);
    expect(
      canUnlockFiles({
        latestProof: { version: 1, status: "approved", snapshotHash: approved },
        snapshotHashMatches: hashesMatch(approved, {
          ...snapshot,
          design: { schema: 1, trim: { w: 60, h: 50 } },
        }),
        orderPaid: true,
      }),
    ).toBe(false);
  });

  it("requires designer approval before payment and allows upload payment first", () => {
    expect(
      canPayForJob({
        artworkSource: "designer",
        latestProof: { status: "pending", snapshotHash: "abc" },
        snapshotHashMatches: true,
        hasUpload: false,
      }).ok,
    ).toBe(false);
    expect(
      canPayForJob({
        artworkSource: "designer",
        latestProof: { status: "approved", snapshotHash: "abc" },
        snapshotHashMatches: true,
        hasUpload: false,
      }).ok,
    ).toBe(true);
    expect(
      canPayForJob({
        artworkSource: "upload",
        latestProof: null,
        snapshotHashMatches: false,
        hasUpload: true,
      }).ok,
    ).toBe(true);
  });
});
