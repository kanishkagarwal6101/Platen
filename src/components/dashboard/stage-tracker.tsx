import { jobTracker } from "@/core/pipeline/tracker";
import type { JobStage } from "@/core/pipeline/stages";

export function StageTracker({ stage }: { stage: JobStage }) {
  const steps = jobTracker(stage);
  return (
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {steps.map((step) => (
        <li
          key={step.stage}
          className="border border-ink/15 bg-surface px-2 py-2 text-xs"
        >
          <span className="block uppercase tracking-[0.12em] text-muted">
            {step.state === "current"
              ? "Now"
              : step.state === "done"
                ? "Done"
                : "Next"}
          </span>
          <span className="text-ink">{step.label}</span>
        </li>
      ))}
    </ol>
  );
}
