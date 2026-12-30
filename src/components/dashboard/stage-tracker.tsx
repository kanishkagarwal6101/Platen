import { jobTracker } from "@/core/pipeline/tracker";
import type { JobStage } from "@/core/pipeline/stages";

export function StageTracker({
  stage,
  audience = "customer",
}: {
  stage: JobStage;
  audience?: "staff" | "customer";
}) {
  const steps = jobTracker(stage, audience);
  return (
    <ol className="grid gap-y-1 sm:auto-cols-fr sm:grid-flow-col sm:gap-y-0">
      {steps.map((step, index) => {
        const done = step.state === "done";
        const current = step.state === "current";
        const reached = done || current;
        return (
          <li
            key={step.stage}
            aria-current={current ? "step" : undefined}
            className="relative flex min-h-10 items-center gap-3 sm:flex-col sm:items-start sm:gap-2"
          >
            {index > 0 ? (
              <span
                aria-hidden
                className={`absolute bottom-1/2 left-[11px] h-full w-0.5 sm:bottom-auto sm:left-auto sm:right-full sm:top-[11px] sm:h-0.5 sm:w-full ${
                  reached ? "bg-ok/70" : "bg-white/15"
                }`}
              />
            ) : null}
            <span
              aria-hidden
              className={`relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs ${
                done
                  ? "border-ok bg-[#1d4a40] text-ok"
                  : current
                    ? "border-white bg-white text-[#0a0d18] shadow-[0_0_18px_rgb(138_220_255/0.8)]"
                    : "border-white/25 bg-[#1a1d2b] text-muted"
              }`}
            >
              {done ? "✓" : index + 1}
            </span>
            <span className={`text-sm sm:pr-3 ${current ? "font-bold text-ink" : "text-muted"}`}>
              {step.label}
              <span className="sr-only">
                {done ? " (done)" : current ? " (now)" : " (next)"}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
