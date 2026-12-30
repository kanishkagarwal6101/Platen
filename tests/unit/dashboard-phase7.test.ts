import { describe, expect, it } from "vitest";
import { parseProductConfig } from "@/core/catalogue/product-config";
import { adminSelfChangeBlock } from "@/core/dashboard/admin-guard";
import { containsProductionLeak, customerJobFiles } from "@/core/dashboard/customer-files";
import { parseQueueQuery, queueOffset, queuePageCount } from "@/core/dashboard/queue-query";
import {
  readStoredJobConfig,
  reorderCompatibility,
} from "@/core/dashboard/reorder-compat";
import {
  stageSpansFromEvents,
  summarisePaidReport,
} from "@/core/dashboard/reports";
import { jobTracker } from "@/core/pipeline/tracker";
import {
  GRANT_DENIED_MESSAGE,
  isGrantDeniedError,
} from "@/server/http/db-error";

const labelsConfig = parseProductConfig({
  code: "LABELS",
  size: {
    minW: 20,
    maxW: 300,
    minH: 20,
    maxH: 300,
    defaultW: 50,
    defaultH: 50,
    presets: [],
  },
  shapes: ["rect", "rounded", "ellipse"],
  orientation: true,
  quantity: { min: 1, max: 10000 },
  print: {
    bleedMm: 2,
    safeMm: 2,
    dpi: 300,
    colourMode: "cmyk",
    mirror: false,
    cutLine: true,
    keepouts: [],
  },
  variableData: false,
  setupFee: 500,
  baseRate: 40000,
});

describe("Phase 7 dashboard helpers", () => {
  it("builds a six-step tracker with the current stage named", () => {
    const steps = jobTracker("proof");
    expect(steps).toHaveLength(6);
    expect(steps.map((step) => step.stage)).toEqual([
      "quote",
      "order",
      "artwork",
      "proof",
      "production",
      "completed",
    ]);
    expect(steps.find((step) => step.stage === "proof")?.state).toBe("current");
    expect(steps.find((step) => step.stage === "artwork")?.state).toBe("done");
    expect(steps.find((step) => step.stage === "production")?.state).toBe("upcoming");
  });

  it("keeps a carried-over reorder only when size and material are still offered", () => {
    const stored = readStoredJobConfig(
      { widthMm: 50, heightMm: 50, materialId: "mat-1", optionIds: [], shape: "rect" },
      100,
    );
    expect(
      reorderCompatibility(stored, {
        productActive: true,
        config: labelsConfig,
        materialIds: ["mat-1"],
        optionIds: [],
      }).ok,
    ).toBe(true);

    const retired = reorderCompatibility(stored, {
      productActive: true,
      config: labelsConfig,
      materialIds: ["mat-2"],
      optionIds: [],
    });
    expect(retired.ok).toBe(false);
    if (!retired.ok) {
      expect(retired.changes.join(" ")).toMatch(/material/i);
    }
  });

  it("exposes files_status to customers and flags production path leaks", () => {
    expect(customerJobFiles("ready")).toEqual({ filesStatus: "ready" });
    expect(containsProductionLeak({ filesStatus: "ready" })).toBe(false);
    expect(
      containsProductionLeak({ path: "production/DH26-00042/file.pdf" }),
    ).toBe(true);
  });

  it("parses queue filters from the URL and paginates on the server", () => {
    const query = parseQueueQuery({
      q: "DH26-00042",
      stage: "proof",
      page: "2",
    });
    expect(query.q).toBe("DH26-00042");
    expect(query.stage).toBe("proof");
    expect(query.page).toBe(2);
    expect(queueOffset(2)).toBe(20);
    expect(queuePageCount(21)).toBe(2);
  });

  it("blocks an admin from removing their own role or disabling themselves", () => {
    expect(
      adminSelfChangeBlock({
        actorId: "a",
        targetId: "a",
        nextRole: "customer",
      }),
    ).toMatch(/admin role/);
    expect(
      adminSelfChangeBlock({
        actorId: "a",
        targetId: "a",
        nextStatus: "disabled",
      }),
    ).toMatch(/disable/);
    expect(
      adminSelfChangeBlock({
        actorId: "a",
        targetId: "b",
        nextRole: "customer",
      }),
    ).toBeNull();
  });

  it("counts paid orders only and averages days per stage", () => {
    const report = summarisePaidReport(
      [
        {
          orderId: "o1",
          paidAt: "2026-12-01T00:00:00.000Z",
          netMinor: 508,
          grossMinor: 610,
          divisionName: "Labels & stickers",
          productName: "Labels",
          completed: true,
        },
        {
          orderId: "o1",
          paidAt: "2026-12-01T00:00:00.000Z",
          netMinor: 1220,
          grossMinor: 1464,
          divisionName: "Labels & stickers",
          productName: "Labels",
          completed: false,
        },
      ],
      stageSpansFromEvents([
        {
          jobId: "j1",
          toStage: "quote",
          createdAt: "2026-12-01T00:00:00.000Z",
        },
        {
          jobId: "j1",
          toStage: "order",
          createdAt: "2026-12-03T00:00:00.000Z",
        },
      ]),
    );
    expect(report.orderCount).toBe(1);
    expect(report.netMinor).toBe(1728);
    expect(report.grossMinor).toBe(2074);
    expect(report.families[0]?.jobs).toBe(2);
    expect(report.averageDaysPerStage[0]?.stage).toBe("quote");
    expect(report.averageDaysPerStage[0]?.averageDays).toBe(2);
  });

  it("treats 42501 as a grant failure, not an empty dashboard", () => {
    expect(isGrantDeniedError({ code: "42501", message: "permission denied" })).toBe(
      true,
    );
    expect(GRANT_DENIED_MESSAGE).toMatch(/42501/);
    expect(GRANT_DENIED_MESSAGE).toMatch(/not an empty result/);
  });
});
