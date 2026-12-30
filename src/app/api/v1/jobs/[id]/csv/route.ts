import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { consumeRateLimit } from "@/server/http/rate-limit";
import { accountIdForUser } from "@/server/jobs/account";
import { attachJobCsv } from "@/server/csv/attach-csv";
import { csvByteLength, parseCsvText, sampleCsv, designFieldNames } from "@/core/csv";
import { CSV_MAX_BYTES } from "@/core/csv/limits";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { parseDesign } from "@/core/layout/design";
import { throwIfSchemaMissing } from "@/server/csv/schema-error";
import { PipelineError } from "@/server/pipeline/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();
const confirmSchema = z.object({
  csvText: z.string().min(1),
  mapping: z.record(z.string(), z.string()).optional(),
  excludedRowNos: z.array(z.number().int().positive()).max(500).optional(),
  copiesPerRow: z.number().int().positive().max(500).optional(),
  confirm: z.boolean().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUserApi();
    const { id } = await context.params;
    const parsed = idSchema.safeParse(id);
    if (!parsed.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const supabase = createServiceSupabase();
    const jobQuery = await supabase
      .from("jobs")
      .select("id, order_id, working_design")
      .eq("id", parsed.data)
      .maybeSingle();
    throwIfSchemaMissing(jobQuery.error);
    if (!jobQuery.data) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const orderQuery = await supabase
      .from("orders")
      .select("account_id")
      .eq("id", jobQuery.data.order_id)
      .maybeSingle();
    const accountId = await accountIdForUser(user.id);
    if (
      user.profile.role !== "admin" &&
      (!orderQuery.data || orderQuery.data.account_id !== accountId)
    ) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const design = jobQuery.data.working_design
      ? parseDesign(jobQuery.data.working_design)
      : null;
    const fields = design ? designFieldNames(design) : [];
    const csv = sampleCsv(fields);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="sample.csv"',
      },
    });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUserApi();
    const { id } = await context.params;
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!consumeRateLimit(`csv:${user.id}:${ip}`, 20, 60_000)) {
      return jsonError(429, "RATE_LIMITED", "Too many CSV uploads. Wait a minute.");
    }
    const accountId = await accountIdForUser(user.id);
    if (user.profile.role !== "admin" && !accountId) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }

    const contentType = request.headers.get("content-type") ?? "";
    let bytes: Uint8Array;
    let mapping: Record<string, string> | undefined;
    let excludedRowNos: number[] | undefined;
    let copiesPerRow: number | undefined;
    let confirm = false;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return jsonError(422, "CSV_REQUIRED", "Attach a CSV file.");
      }
      if (file.size > CSV_MAX_BYTES) {
        return jsonError(422, "CSV_TOO_LARGE", "CSV files are limited to 1 MB.");
      }
      bytes = new Uint8Array(await file.arrayBuffer());
      const mappingRaw = form.get("mapping");
      if (typeof mappingRaw === "string" && mappingRaw.length > 0) {
        mapping = z.record(z.string(), z.string()).parse(JSON.parse(mappingRaw) as unknown);
      }
      confirm = form.get("confirm") === "true";
      const copiesRaw = form.get("copiesPerRow");
      if (typeof copiesRaw === "string" && copiesRaw.length > 0) {
        copiesPerRow = Number.parseInt(copiesRaw, 10);
      }
      const excludedRaw = form.get("excludedRowNos");
      if (typeof excludedRaw === "string" && excludedRaw.length > 0) {
        excludedRowNos = z.array(z.number().int().positive()).parse(JSON.parse(excludedRaw) as unknown);
      }
    } else {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return jsonError(400, "INVALID_JSON", "Send a JSON body or a CSV file.");
      }
      const parsed = confirmSchema.safeParse(body);
      if (!parsed.success) {
        return jsonError(422, "INVALID_CSV", "Send CSV text and an optional column mapping.");
      }
      if (csvByteLength(parsed.data.csvText) > CSV_MAX_BYTES) {
        return jsonError(422, "CSV_TOO_LARGE", "CSV files are limited to 1 MB.");
      }
      const checked = parseCsvText(parsed.data.csvText);
      if (!checked.ok) {
        return jsonError(422, checked.code, checked.message);
      }
      bytes = new TextEncoder().encode(parsed.data.csvText);
      mapping = parsed.data.mapping;
      excludedRowNos = parsed.data.excludedRowNos;
      copiesPerRow = parsed.data.copiesPerRow;
      confirm = parsed.data.confirm === true;
    }

    const result = await attachJobCsv({
      jobId: parsedId.data,
      accountId,
      actorRole: user.profile.role === "admin" ? "admin" : "customer",
      bytes,
      mapping,
      excludedRowNos,
      copiesPerRow,
      confirm,
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof PipelineError) {
      return handlePipelineRouteError(error);
    }
    return handlePipelineRouteError(error);
  }
}
