import { JOB_STAGES, type JobStage } from "./stages";

export type TrackerStepState = "done" | "current" | "upcoming";

export type TrackerStep = {
  stage: JobStage;
  label: string;
  state: TrackerStepState;
};

const LABELS: Record<JobStage, string> = {
  quote: "Quote",
  order: "Order",
  artwork: "Artwork",
  proof: "Proof",
  production: "Production",
  completed: "Completed",
};

const CUSTOMER_LABELS: Record<JobStage, string> = {
  quote: "Saved",
  order: "Paid",
  artwork: "Artwork",
  proof: "Preview",
  production: "Printing",
  completed: "Done",
};

/** Six-step tracker for a job (SPEC §10). Status is named in text, not colour alone. */
export function jobTracker(
  stage: JobStage,
  audience: "staff" | "customer" = "staff",
): TrackerStep[] {
  const labels = audience === "customer" ? CUSTOMER_LABELS : LABELS;
  const currentIndex = JOB_STAGES.indexOf(stage);
  return JOB_STAGES.map((item, index) => ({
    stage: item,
    label: labels[item],
    state:
      index < currentIndex ? "done" : index === currentIndex ? "current" : "upcoming",
  }));
}

export function stageLabel(stage: JobStage): string {
  return LABELS[stage];
}

export function customerStageLabel(stage: JobStage): string {
  return CUSTOMER_LABELS[stage];
}
