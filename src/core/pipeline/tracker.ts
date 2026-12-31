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

/** Six-step tracker for a job (SPEC §10). Customers and staff see the PRD §11 names. Status is named in text, not colour alone. */
export function jobTracker(stage: JobStage): TrackerStep[] {
  const currentIndex = JOB_STAGES.indexOf(stage);
  return JOB_STAGES.map((item, index) => ({
    stage: item,
    label: LABELS[item],
    state:
      index < currentIndex ? "done" : index === currentIndex ? "current" : "upcoming",
  }));
}

export function stageLabel(stage: JobStage): string {
  return LABELS[stage];
}
