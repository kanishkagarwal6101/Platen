import { describe, expect, it } from "vitest";
import { planAdvance, stagesAfterPayment } from "@/core/pipeline/advance";
import type { AdvanceContext } from "@/core/pipeline/advance";

function ctx(partial: Partial<AdvanceContext> & Pick<AdvanceContext, "from" | "to" | "actor">): AdvanceContext {
  return {
    orderPaid: true,
    artworkSource: "designer",
    hasCurrentProof: true,
    latestProofApproved: true,
    filesStatus: "ready",
    ...partial,
  };
}

describe("advanceJob rules", () => {
  it("lets payment move quote to order", () => {
    expect(
      planAdvance(
        ctx({ from: "quote", to: "order", actor: "system", orderPaid: true }),
      ).ok,
    ).toBe(true);
  });

  it("refuses quote to order without payment", () => {
    const plan = planAdvance(
      ctx({ from: "quote", to: "order", actor: "system", orderPaid: false }),
    );
    expect(plan.ok).toBe(false);
  });

  it("refuses an admin skipping from quote to production", () => {
    const plan = planAdvance(
      ctx({ from: "quote", to: "production", actor: "admin" }),
    );
    expect(plan.ok).toBe(false);
  });

  it("lets an admin start production only when files are ready and the proof is approved", () => {
    expect(
      planAdvance(ctx({ from: "proof", to: "production", actor: "admin" })).ok,
    ).toBe(true);
    expect(
      planAdvance(
        ctx({
          from: "proof",
          to: "production",
          actor: "admin",
          filesStatus: "locked",
        }),
      ).ok,
    ).toBe(false);
  });

  it("returns a proof to artwork only as a system change request", () => {
    expect(
      planAdvance(ctx({ from: "proof", to: "artwork", actor: "system" })).ok,
    ).toBe(true);
    expect(
      planAdvance(ctx({ from: "proof", to: "artwork", actor: "admin" })).ok,
    ).toBe(false);
  });

  it("after designer payment, walks order → artwork → proof when already approved", () => {
    expect(
      stagesAfterPayment({ latestProofApproved: true, hasCurrentProof: true }),
    ).toEqual(["order", "artwork", "proof"]);
  });

  it("after upload payment, stops at artwork until a proof is issued", () => {
    expect(
      stagesAfterPayment({ latestProofApproved: false, hasCurrentProof: false }),
    ).toEqual(["order", "artwork"]);
  });
});
