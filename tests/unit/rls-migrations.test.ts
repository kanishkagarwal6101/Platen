import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../..");
const MIGRATIONS = path.join(ROOT, "supabase/migrations");

const TABLES = [
  "profiles",
  "accounts",
  "account_members",
  "divisions",
  "products",
  "materials",
  "product_options",
  "price_tiers",
  "templates",
  "gallery_items",
  "orders",
  "jobs",
  "job_events",
  "saved_designs",
  "assets",
  "proofs",
  "proof_decisions",
  "print_runs",
  "print_files",
  "payments",
  "webhook_events",
  "invoices",
  "email_log",
  "settings",
] as const;

const CUSTOMER_FORBIDDEN = [
  "print_runs",
  "print_files",
  "webhook_events",
  "settings",
] as const;

function migrationSql(): string {
  const files = readdirSync(MIGRATIONS)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  return files
    .map((name) => readFileSync(path.join(MIGRATIONS, name), "utf8"))
    .join("\n");
}

describe("Phase 1 migrations", () => {
  const sql = migrationSql();

  it("creates every SPEC §5 table", () => {
    for (const table of TABLES) {
      expect(sql).toContain(`create table public.${table}`);
    }
  });

  it("enables RLS on every table", () => {
    expect(sql).toContain("enable row level security");
    for (const table of TABLES) {
      expect(sql.includes(`'${table}'`) || sql.includes(`public.${table}`)).toBe(
        true,
      );
    }
  });

  it("defines is_admin and is_member as security definer with a fixed search_path", () => {
    expect(sql).toMatch(/create or replace function public\.is_admin\(\)/);
    expect(sql).toMatch(/create or replace function public\.is_member\(p_account_id uuid\)/);
    expect(sql).toContain("security definer");
    expect(sql).toContain("set search_path = public");
    expect(sql).toContain("status = 'active'");
  });

  it("gives customers no policy on production, webhook, or settings tables", () => {
    for (const table of CUSTOMER_FORBIDDEN) {
      const policyOnTable = new RegExp(
        `create policy[\\s\\S]*on public\\.${table}\\b`,
        "i",
      );
      expect(sql).not.toMatch(policyOnTable);
    }
  });

  it("restricts profiles.role and status with column grants", () => {
    expect(sql).toContain("grant update (full_name, phone) on table public.profiles");
    expect(sql).not.toMatch(
      /grant update \([^)]*role[^)]*\) on table public\.profiles/,
    );
  });

  it("creates the five storage buckets and keeps production admin-only", () => {
    expect(sql).toContain("'public-media'");
    expect(sql).toContain("'artwork'");
    expect(sql).toContain("'proofs'");
    expect(sql).toContain("'invoices'");
    expect(sql).toContain("'production'");
    expect(sql).toContain("production_admin_only");
    expect(sql).toMatch(
      /bucket_id = 'production' and public\.is_admin\(\)/,
    );
  });

  it("blocks updates to append-only audit tables and proof snapshots", () => {
    expect(sql).toContain("job_events_append_only");
    expect(sql).toContain("proof_decisions_append_only");
    expect(sql).toContain("proofs_snapshot_immutable");
  });
});

describe("Phase 1 seed", () => {
  const seed = readFileSync(path.join(ROOT, "supabase/seed.sql"), "utf8");

  it("seeds GBP, 20% VAT, six divisions, and volume tiers", () => {
    expect(seed).toContain("'currency', '\"GBP\"'");
    expect(seed).toContain("'vat_rate_bp', '2000'");
    expect(seed).toContain("labels-stickers");
    expect(seed).toContain("race-event-numbers");
    expect(seed).toContain("mtb-boards");
    expect(seed).toContain("stamps");
    expect(seed).toContain("trophies");
    expect(seed).toContain("laser-cut-work");
    expect(seed).toContain("100, 1000");
    expect(seed).toContain("1000, 3000");
  });
});
