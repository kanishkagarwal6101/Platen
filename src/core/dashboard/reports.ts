export type PaidReportJob = {
  orderId: string;
  paidAt: string;
  netMinor: number;
  grossMinor: number;
  divisionName: string;
  productName: string;
  completed: boolean;
};

export type StageSpan = {
  stage: string;
  enteredAt: string;
  leftAt: string | null;
};

export type FamilyReport = {
  divisionName: string;
  orders: number;
  jobs: number;
  netMinor: number;
  grossMinor: number;
  completed: number;
};

export type PaidReport = {
  orderCount: number;
  jobCount: number;
  netMinor: number;
  grossMinor: number;
  completedJobs: number;
  families: FamilyReport[];
  averageDaysPerStage: { stage: string; averageDays: number; samples: number }[];
};

/** Reports count paid orders only (SPEC §11). Money stays integer minor units. */
export function summarisePaidReport(
  jobs: readonly PaidReportJob[],
  spans: readonly StageSpan[],
): PaidReport {
  const orderIds = new Set(jobs.map((job) => job.orderId));
  const families = new Map<string, FamilyReport>();
  let netMinor = 0;
  let grossMinor = 0;
  let completedJobs = 0;

  for (const job of jobs) {
    netMinor += job.netMinor;
    grossMinor += job.grossMinor;
    if (job.completed) {
      completedJobs += 1;
    }
    const current = families.get(job.divisionName) ?? {
      divisionName: job.divisionName,
      orders: 0,
      jobs: 0,
      netMinor: 0,
      grossMinor: 0,
      completed: 0,
    };
    current.jobs += 1;
    current.netMinor += job.netMinor;
    current.grossMinor += job.grossMinor;
    if (job.completed) {
      current.completed += 1;
    }
    families.set(job.divisionName, current);
  }

  const ordersByFamily = new Map<string, Set<string>>();
  for (const job of jobs) {
    const set = ordersByFamily.get(job.divisionName) ?? new Set<string>();
    set.add(job.orderId);
    ordersByFamily.set(job.divisionName, set);
  }
  for (const family of families.values()) {
    family.orders = ordersByFamily.get(family.divisionName)?.size ?? 0;
  }

  return {
    orderCount: orderIds.size,
    jobCount: jobs.length,
    netMinor,
    grossMinor,
    completedJobs,
    families: [...families.values()].sort((a, b) =>
      a.divisionName.localeCompare(b.divisionName),
    ),
    averageDaysPerStage: averageDaysPerStage(spans),
  };
}

export function averageDaysPerStage(
  spans: readonly StageSpan[],
): { stage: string; averageDays: number; samples: number }[] {
  const totals = new Map<string, { ms: number; samples: number }>();
  for (const span of spans) {
    if (!span.leftAt) {
      continue;
    }
    const start = Date.parse(span.enteredAt);
    const end = Date.parse(span.leftAt);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
      continue;
    }
    const current = totals.get(span.stage) ?? { ms: 0, samples: 0 };
    current.ms += end - start;
    current.samples += 1;
    totals.set(span.stage, current);
  }
  return [...totals.entries()]
    .map(([stage, value]) => ({
      stage,
      averageDays: value.samples === 0 ? 0 : value.ms / value.samples / 86_400_000,
      samples: value.samples,
    }))
    .sort((a, b) => a.stage.localeCompare(b.stage));
}

export function stageSpansFromEvents(
  events: readonly {
    jobId: string;
    toStage: string | null;
    createdAt: string;
  }[],
): StageSpan[] {
  const byJob = new Map<string, { toStage: string | null; createdAt: string }[]>();
  for (const event of events) {
    const list = byJob.get(event.jobId) ?? [];
    list.push({ toStage: event.toStage, createdAt: event.createdAt });
    byJob.set(event.jobId, list);
  }
  const spans: StageSpan[] = [];
  for (const list of byJob.values()) {
    const ordered = [...list].sort(
      (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
    );
    for (let i = 0; i < ordered.length; i += 1) {
      const current = ordered[i];
      if (!current?.toStage) {
        continue;
      }
      spans.push({
        stage: current.toStage,
        enteredAt: current.createdAt,
        leftAt: ordered[i + 1]?.createdAt ?? null,
      });
    }
  }
  return spans;
}
