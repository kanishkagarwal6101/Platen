import { beforeEach, describe, expect, it, vi } from "vitest";

const rows = vi.hoisted(() => ({
  jobs: null as Record<string, unknown> | null,
  orders: null as Record<string, unknown> | null,
}));

vi.mock("@/server/supabase/admin-client", () => ({
  createServiceSupabase: () => ({
    from: (table: "jobs" | "orders") => {
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => ({ data: rows[table], error: null }),
      };
      return query;
    },
  }),
}));

const { requireEditableJob } = await import("@/server/uploads/attach-artwork");

describe("uploading artwork to a job", () => {
  beforeEach(() => {
    rows.jobs = { id: "job", order_id: "order", stage: "quote", archived_at: null };
    rows.orders = { account_id: "mine", status: "draft" };
  });

  it("allows the owner while the job is a quote, or paid and waiting for artwork", async () => {
    await expect(requireEditableJob({ jobId: "job", accountId: "mine" })).resolves.toBeUndefined();
    rows.jobs = { ...rows.jobs, stage: "artwork" };
    rows.orders = { account_id: "mine", status: "paid" };
    await expect(requireEditableJob({ jobId: "job", accountId: "mine" })).resolves.toBeUndefined();
  });

  it("hides another customer's job behind a 404", async () => {
    await expect(requireEditableJob({ jobId: "job", accountId: "theirs" })).rejects.toMatchObject({
      status: 404,
    });
  });

  it("refuses removed jobs and jobs already past artwork", async () => {
    rows.jobs = { ...rows.jobs, archived_at: "2026-12-30" };
    await expect(requireEditableJob({ jobId: "job", accountId: "mine" })).rejects.toMatchObject({
      status: 404,
    });
    rows.jobs = { ...rows.jobs, archived_at: null, stage: "production" };
    rows.orders = { account_id: "mine", status: "paid" };
    await expect(requireEditableJob({ jobId: "job", accountId: "mine" })).rejects.toMatchObject({
      status: 409,
    });
  });
});
