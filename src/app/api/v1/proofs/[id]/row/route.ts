import { NextResponse } from "next/server";
import { z } from "zod";
import { parseDesign } from "@/core/layout/design";
import { parseCsvSnapshotRows } from "@/core/csv/snapshot";
import { requireUserApi } from "@/server/auth/session";
import { handleAuthRouteError, jsonError } from "@/server/http/auth-response";
import { createUserSupabase } from "@/server/supabase/user-client";
import { loadProofImages } from "@/server/assets/session-images";
import { renderProofPng } from "@/server/proofs/render-proof";
import type { ProofSnapshot } from "@/core/proofs/canonical";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();
const querySchema = z.object({
  rowNo: z.coerce.number().int().positive(),
});

/** Watermarked proof of one CSV row. Customers never receive production files. */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireUserApi();
    const { id } = await context.params;
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const url = new URL(request.url);
    const parsedQuery = querySchema.safeParse({ rowNo: url.searchParams.get("rowNo") });
    if (!parsedQuery.success) {
      return jsonError(422, "INVALID_ROW", "Name a CSV row.");
    }

    const supabase = await createUserSupabase();
    const { data: proof } = await supabase
      .from("proofs")
      .select("id, job_id, snapshot")
      .eq("id", parsedId.data)
      .maybeSingle();
    if (!proof) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const snapshot = proof.snapshot as ProofSnapshot;
    const rows = parseCsvSnapshotRows(snapshot.csvRows);
    const row = rows?.find((item) => item.rowNo === parsedQuery.data.rowNo);
    if (!row || !snapshot.design) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const print =
      snapshot.print && typeof snapshot.print === "object"
        ? (snapshot.print as Record<string, unknown>)
        : {};
    const design = parseDesign(snapshot.design);
    const colourMode = print.colourMode === "mono" ? "mono" : "cmyk";
    const png = renderProofPng({
      design,
      images: await loadProofImages(proof.job_id, design, colourMode),
      bleedMm: typeof print.bleedMm === "number" ? print.bleedMm : 0,
      safeMm: typeof print.safeMm === "number" ? print.safeMm : 0,
      colourMode,
      fields: row.values,
    });
    return new NextResponse(Buffer.from(png.pngBytes), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
