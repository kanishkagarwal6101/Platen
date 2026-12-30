import type { ArtworkSource, FilesStatus, JobStage } from "./stages";

export type AdvanceActor = "system" | "admin" | "customer";

export type AdvanceContext = {
  from: JobStage;
  to: JobStage;
  actor: AdvanceActor;
  orderPaid: boolean;
  artworkSource: ArtworkSource;
  hasCurrentProof: boolean;
  latestProofApproved: boolean;
  filesStatus: FilesStatus;
};

export type AdvancePlan =
  | { ok: true }
  | { ok: false; code: "ILLEGAL_MOVE"; message: string };

/**
 * SPEC §9.1 allowed moves. Anything else is a 409.
 * Designer jobs may already be approved while still a quote (D-2); that does
 * not change stage until payment.
 */
export function planAdvance(ctx: AdvanceContext): AdvancePlan {
  const key = `${ctx.from}->${ctx.to}`;

  if (key === "quote->order") {
    if (ctx.actor !== "system") {
      return refuse("Only payment verification can move a quote to an order.");
    }
    if (!ctx.orderPaid) {
      return refuse("A quote becomes an order only after payment is verified.");
    }
    return { ok: true };
  }

  if (key === "order->artwork") {
    if (ctx.actor !== "system" && ctx.actor !== "admin") {
      return refuse("Only the system or an admin can open artwork after payment.");
    }
    if (!ctx.orderPaid) {
      return refuse("Artwork opens only after the order is paid.");
    }
    return { ok: true };
  }

  if (key === "artwork->proof") {
    if (ctx.actor !== "system" && ctx.actor !== "admin") {
      return refuse("Only the system or an admin can issue a proof.");
    }
    if (!ctx.hasCurrentProof) {
      return refuse("A current proof version is required before the proof stage.");
    }
    return { ok: true };
  }

  if (key === "proof->artwork") {
    if (ctx.actor !== "system") {
      return refuse("Only a customer change request returns a job to artwork.");
    }
    return { ok: true };
  }

  if (key === "proof->production") {
    if (ctx.actor !== "admin") {
      return refuse("Only an admin can start production.");
    }
    if (!ctx.latestProofApproved) {
      return refuse("Production needs an approved current proof.");
    }
    if (ctx.filesStatus !== "ready") {
      return refuse("Production needs print files that are ready.");
    }
    return { ok: true };
  }

  if (key === "production->completed") {
    if (ctx.actor !== "admin") {
      return refuse("Only an admin can complete a job.");
    }
    return { ok: true };
  }

  return refuse(`Cannot move a job from ${ctx.from} to ${ctx.to}.`);
}

function refuse(message: string): AdvancePlan {
  return { ok: false, code: "ILLEGAL_MOVE", message };
}

/**
 * After payment: quote → order, then order → artwork.
 * If the current proof is already approved (designer path, D-2), also artwork → proof.
 */
export function stagesAfterPayment(args: {
  latestProofApproved: boolean;
  hasCurrentProof: boolean;
}): JobStage[] {
  const stages: JobStage[] = ["order", "artwork"];
  if (args.latestProofApproved && args.hasCurrentProof) {
    stages.push("proof");
  }
  return stages;
}

export function nextAdminStage(from: JobStage): JobStage | null {
  if (from === "order") {
    return "artwork";
  }
  if (from === "artwork") {
    return "proof";
  }
  if (from === "proof") {
    return "production";
  }
  if (from === "production") {
    return "completed";
  }
  return null;
}
