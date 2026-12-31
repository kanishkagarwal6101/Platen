import "server-only";

import { createHash } from "node:crypto";
import { PDFDocument } from "pdf-lib";
import { parseProductConfig } from "@/core/catalogue/product-config";
import { firstMappedValue, designFieldNames } from "@/core/csv/fields";
import { MAIN_PDF_MAX_BYTES, PRINT_LEASE_MS, nextPrintBatch } from "@/core/csv";
import { parseDesign } from "@/core/layout/design";
import {
  printFilename,
  printOutputLabel,
  productionObjectPath,
} from "@/core/naming/print-filename";
import { canUnlockFiles, latestProof } from "@/core/pipeline/unlock";
import type { ProofSnapshot } from "@/core/proofs/canonical";
import { loadDesignImages } from "@/server/assets/stored-artwork";
import { hashesMatch } from "@/server/proofs/hash";
import { renderPrintFiles } from "@/server/rendering/print-engine";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { throwIfSchemaMissing } from "@/server/csv/schema-error";
import { csvRowsFromSnapshot } from "@/server/print/snapshot-csv";
import { kickPrintWorker } from "@/server/print/kick-worker";
import { adminNotifyAddress, queueEmail } from "@/server/email/notify";

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

async function failRun(
  runId: string,
  jobId: string,
  orderId: string,
  message: string,
): Promise<void> {
  const supabase = createServiceSupabase();
  await supabase
    .from("print_runs")
    .update({ status: "failed", error: message, lease_until: null })
    .eq("id", runId);
  await supabase.from("jobs").update({ files_status: "failed" }).eq("id", jobId);
  const admin = adminNotifyAddress();
  if (admin) {
    await queueEmail({
      to: admin,
      template: "print_run_failed",
      dedupeKey: `job:${jobId}:print-failed:${runId}`,
      text: `Print run failed for job ${jobId}: ${message}`,
      actionPath: `/admin/jobs/${jobId}`,
      actionLabel: "Open the job",
      orderId,
      jobId,
    });
  }
}

async function replacePrintFile(args: {
  runId: string;
  rowNo: number | null;
  kind: "pdf" | "png";
  path: string;
  filename: string;
  bytes: Uint8Array;
}): Promise<void> {
  const supabase = createServiceSupabase();
  // Filename is stable across retries, including split main-PDF parts.
  await supabase
    .from("print_files")
    .delete()
    .eq("print_run_id", args.runId)
    .eq("filename", args.filename);
  const inserted = await supabase.from("print_files").insert({
    print_run_id: args.runId,
    row_no: args.rowNo,
    kind: args.kind,
    path: args.path,
    filename: args.filename,
    bytes: args.bytes.byteLength,
    sha256: sha256(args.bytes),
  });
  throwIfSchemaMissing(inserted.error);
  if (inserted.error) {
    throw new Error("Could not record a print file.");
  }
}

async function approvalDateForProof(proofId: string): Promise<Date> {
  const supabase = createServiceSupabase();
  const { data: decision } = await supabase
    .from("proof_decisions")
    .select("decided_at")
    .eq("proof_id", proofId)
    .in("decision", ["approved", "carried_over"])
    .order("decided_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return decision?.decided_at ? new Date(decision.decided_at) : new Date();
}

async function assembleMainPdf(args: {
  runId: string;
  orderNumber: string;
  productCode: string;
  approvalDate: Date;
  jobNo: number;
  rowPdfPaths: string[];
}): Promise<void> {
  const supabase = createServiceSupabase();
  const merged = await PDFDocument.create();
  for (const path of args.rowPdfPaths) {
    const downloaded = await supabase.storage.from("production").download(path);
    if (downloaded.error || !downloaded.data) {
      throw new Error("Could not read a row PDF to build the main file.");
    }
    const bytes = new Uint8Array(await downloaded.data.arrayBuffer());
    const source = await PDFDocument.load(bytes);
    const copied = await merged.copyPages(source, source.getPageIndices());
    for (const page of copied) {
      merged.addPage(page);
    }
  }

  const parts: Uint8Array[] = [];
  const full = await merged.save();
  if (full.byteLength <= MAIN_PDF_MAX_BYTES) {
    parts.push(full);
  } else {
    let start = 0;
    const pageCount = merged.getPageCount();
    while (start < pageCount) {
      let end = start + 1;
      let lastGood = await (async () => {
        const slice = await PDFDocument.create();
        const pages = await slice.copyPages(merged, [start]);
        for (const page of pages) {
          slice.addPage(page);
        }
        return slice.save();
      })();
      while (end < pageCount) {
        const slice = await PDFDocument.create();
        const indices = Array.from({ length: end - start + 1 }, (_, i) => start + i);
        const pages = await slice.copyPages(merged, indices);
        for (const page of pages) {
          slice.addPage(page);
        }
        const saved = await slice.save();
        if (saved.byteLength > MAIN_PDF_MAX_BYTES) {
          break;
        }
        lastGood = saved;
        end += 1;
      }
      parts.push(lastGood);
      start = end;
    }
  }

  for (let index = 0; index < parts.length; index += 1) {
    const bytes = parts[index];
    if (!bytes) {
      continue;
    }
    const output =
      parts.length === 1
        ? printOutputLabel({ jobNo: args.jobNo })
        : `${printOutputLabel({ jobNo: args.jobNo })}-PART-${String(index + 1).padStart(2, "0")}`;
    const filename = printFilename({
      orderNumber: args.orderNumber,
      productCode: args.productCode,
      approvalDate: args.approvalDate,
      jobNo: args.jobNo,
      output,
      extension: "pdf",
    });
    const path = productionObjectPath(args.orderNumber, filename);
    const uploaded = await supabase.storage
      .from("production")
      .upload(path, bytes, { contentType: "application/pdf", upsert: true });
    if (uploaded.error) {
      throw new Error("Could not store the main print PDF.");
    }
    await replacePrintFile({
      runId: args.runId,
      rowNo: null,
      kind: "pdf",
      path,
      filename,
      bytes,
    });
  }
}

export async function processPrintRun(printRunId: string): Promise<{
  claimed: boolean;
  rowsDone: number;
  rowsTotal: number;
  status: string;
}> {
  const supabase = createServiceSupabase();
  const runQuery = await supabase
    .from("print_runs")
    .select("id, job_id, proof_id, status, rows_total, rows_done, lease_until")
    .eq("id", printRunId)
    .maybeSingle();
  throwIfSchemaMissing(runQuery.error);
  const run = runQuery.data;
  if (!run) {
    return { claimed: false, rowsDone: 0, rowsTotal: 0, status: "missing" };
  }
  if (run.status === "ready") {
    return {
      claimed: false,
      rowsDone: run.rows_done,
      rowsTotal: run.rows_total,
      status: "ready",
    };
  }

  const jobQuery = await supabase
    .from("jobs")
    .select("id, order_id, job_no, product_id, files_status")
    .eq("id", run.job_id)
    .maybeSingle();
  throwIfSchemaMissing(jobQuery.error);
  const job = jobQuery.data;
  if (!job) {
    return { claimed: false, rowsDone: run.rows_done, rowsTotal: run.rows_total, status: run.status };
  }
  const orderQuery = await supabase
    .from("orders")
    .select("id, account_id, order_number, status")
    .eq("id", job.order_id)
    .maybeSingle();
  const order = orderQuery.data;
  if (!order) {
    return { claimed: false, rowsDone: run.rows_done, rowsTotal: run.rows_total, status: run.status };
  }

  const proofsQuery = await supabase
    .from("proofs")
    .select("id, version, status, snapshot, snapshot_hash")
    .eq("job_id", job.id);
  const current = latestProof(proofsQuery.data ?? []);
  const snapshot = current?.snapshot as ProofSnapshot | undefined;
  const hashOk = Boolean(
    current && snapshot && hashesMatch(current.snapshot_hash, snapshot),
  );
  // The worker checks the gate independently of the download route (SPEC §9.2).
  if (
    !canUnlockFiles({
      latestProof: current
        ? {
            version: current.version,
            status: current.status as "pending" | "approved" | "changes_requested" | "superseded",
            snapshotHash: current.snapshot_hash,
          }
        : null,
      snapshotHashMatches: hashOk,
      orderPaid: order.status === "paid",
    })
  ) {
    await failRun(run.id, job.id, order.id, "The approval and payment gate is closed.");
    return { claimed: false, rowsDone: run.rows_done, rowsTotal: run.rows_total, status: "failed" };
  }
  if (!current || !snapshot || current.id !== run.proof_id) {
    await failRun(run.id, job.id, order.id, "Print files must come from the approved snapshot.");
    return { claimed: false, rowsDone: run.rows_done, rowsTotal: run.rows_total, status: "failed" };
  }

  const nowIso = new Date().toISOString();
  const leaseUntil = new Date(Date.now() + PRINT_LEASE_MS).toISOString();
  const claimed = await supabase
    .from("print_runs")
    .update({ status: "running", lease_until: leaseUntil, error: null })
    .eq("id", run.id)
    .in("status", ["queued", "running", "failed"])
    .or(`lease_until.is.null,lease_until.lt.${nowIso}`)
    .select("id, rows_done, rows_total")
    .maybeSingle();
  if (!claimed.data) {
    return {
      claimed: false,
      rowsDone: run.rows_done,
      rowsTotal: run.rows_total,
      status: run.status,
    };
  }

  const csvRows = csvRowsFromSnapshot(snapshot);
  if (!csvRows || csvRows.length === 0) {
    await failRun(run.id, job.id, order.id, "This print run has no CSV rows.");
    return { claimed: true, rowsDone: 0, rowsTotal: run.rows_total, status: "failed" };
  }
  if (!snapshot.design) {
    await failRun(run.id, job.id, order.id, "The approved snapshot has no design.");
    return { claimed: true, rowsDone: 0, rowsTotal: run.rows_total, status: "failed" };
  }

  try {
    const productQuery = await supabase
      .from("products")
      .select("config")
      .eq("id", job.product_id)
      .maybeSingle();
    if (!productQuery.data) {
      throw new Error("Product is missing.");
    }
    const config = parseProductConfig(productQuery.data.config);
    const design = parseDesign(snapshot.design);
    const fields = designFieldNames(design);
    const images = await loadDesignImages({
      accountId: order.account_id,
      design,
      dpi: config.print.dpi,
      colourMode: config.print.colourMode,
    });
    const approvalDate = await approvalDateForProof(current.id);
    const batch = nextPrintBatch(claimed.data.rows_done, csvRows.length);

    await supabase.from("jobs").update({ files_status: "generating" }).eq("id", job.id);

    for (let index = batch.start; index < batch.end; index += 1) {
      const row = csvRows[index];
      if (!row) {
        continue;
      }
      const rendered = await renderPrintFiles({
        design,
        images,
        fields: row.values,
        rules: {
          bleedMm: config.print.bleedMm,
          dpi: config.print.dpi,
          colourMode: config.print.colourMode,
          mirror: config.print.mirror,
          cutLine: config.print.cutLine,
        },
        names: {
          orderNumber: order.order_number,
          productCode: config.code,
          approvalDate,
          jobNo: job.job_no,
          rowNo: row.rowNo,
          firstMappedValue: firstMappedValue(fields, row.values),
        },
      });
      const pdfName = rendered.pdfFilename ?? `row-${row.rowNo}.pdf`;
      const pngName = rendered.pngFilename ?? `row-${row.rowNo}.png`;
      const pdfPath = productionObjectPath(order.order_number, pdfName);
      const pngPath = productionObjectPath(order.order_number, pngName);
      const pdfUp = await supabase.storage
        .from("production")
        .upload(pdfPath, rendered.pdfBytes, { contentType: "application/pdf", upsert: true });
      const pngUp = await supabase.storage
        .from("production")
        .upload(pngPath, rendered.pngBytes, { contentType: "image/png", upsert: true });
      if (pdfUp.error || pngUp.error) {
        throw new Error("Could not store production files.");
      }
      await replacePrintFile({
        runId: run.id,
        rowNo: row.rowNo,
        kind: "pdf",
        path: pdfPath,
        filename: pdfName,
        bytes: rendered.pdfBytes,
      });
      await replacePrintFile({
        runId: run.id,
        rowNo: row.rowNo,
        kind: "png",
        path: pngPath,
        filename: pngName,
        bytes: rendered.pngBytes,
      });
    }

    const rowsDone = batch.end;
    await supabase
      .from("print_runs")
      .update({ rows_done: rowsDone, lease_until: null })
      .eq("id", run.id);

    if (rowsDone < csvRows.length) {
      kickPrintWorker(run.id);
      return {
        claimed: true,
        rowsDone,
        rowsTotal: csvRows.length,
        status: "running",
      };
    }

    const filesQuery = await supabase
      .from("print_files")
      .select("row_no, kind, path")
      .eq("print_run_id", run.id)
      .not("row_no", "is", null)
      .order("row_no");
    const rowPdfs = (filesQuery.data ?? [])
      .filter((file) => file.kind === "pdf" && file.row_no !== null)
      .sort((a, b) => (a.row_no ?? 0) - (b.row_no ?? 0))
      .map((file) => file.path);

    await assembleMainPdf({
      runId: run.id,
      orderNumber: order.order_number,
      productCode: config.code,
      approvalDate,
      jobNo: job.job_no,
      rowPdfPaths: rowPdfs,
    });

    const firstRow = csvRows[0];
    if (firstRow) {
      const mainPng = await renderPrintFiles({
        design,
        images,
        fields: firstRow.values,
        rules: {
          bleedMm: config.print.bleedMm,
          dpi: config.print.dpi,
          colourMode: config.print.colourMode,
          mirror: config.print.mirror,
          cutLine: config.print.cutLine,
        },
        names: {
          orderNumber: order.order_number,
          productCode: config.code,
          approvalDate,
          jobNo: job.job_no,
        },
      });
      const pngName = mainPng.pngFilename ?? "print.png";
      const pngPath = productionObjectPath(order.order_number, pngName);
      const pngUp = await supabase.storage
        .from("production")
        .upload(pngPath, mainPng.pngBytes, { contentType: "image/png", upsert: true });
      if (pngUp.error) {
        throw new Error("Could not store the main print PNG.");
      }
      await replacePrintFile({
        runId: run.id,
        rowNo: null,
        kind: "png",
        path: pngPath,
        filename: pngName,
        bytes: mainPng.pngBytes,
      });
    }

    const countQuery = await supabase
      .from("print_files")
      .select("id, row_no, kind")
      .eq("print_run_id", run.id);
    const files = countQuery.data ?? [];
    const rowPdfCount = files.filter((file) => file.row_no !== null && file.kind === "pdf").length;
    const rowPngCount = files.filter((file) => file.row_no !== null && file.kind === "png").length;
    if (rowPdfCount !== csvRows.length || rowPngCount !== csvRows.length) {
      throw new Error(
        `Expected ${csvRows.length} row PDFs and PNGs, found ${rowPdfCount} PDFs and ${rowPngCount} PNGs.`,
      );
    }

    await supabase
      .from("print_runs")
      .update({ status: "ready", rows_done: csvRows.length, lease_until: null, error: null })
      .eq("id", run.id);
    await supabase.from("jobs").update({ files_status: "ready" }).eq("id", job.id);
    return {
      claimed: true,
      rowsDone: csvRows.length,
      rowsTotal: csvRows.length,
      status: "ready",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Print run failed";
    await failRun(run.id, job.id, order.id, message);
    return {
      claimed: true,
      rowsDone: claimed.data.rows_done,
      rowsTotal: csvRows.length,
      status: "failed",
    };
  }
}

export async function restartExpiredPrintRuns(): Promise<number> {
  const supabase = createServiceSupabase();
  const nowIso = new Date().toISOString();
  const query = await supabase
    .from("print_runs")
    .select("id")
    .in("status", ["queued", "running"])
    .or(`lease_until.is.null,lease_until.lt.${nowIso}`);
  throwIfSchemaMissing(query.error);
  const runs = query.data ?? [];
  for (const run of runs) {
    kickPrintWorker(run.id);
  }
  return runs.length;
}

export async function retryPrintRun(printRunId: string): Promise<void> {
  const supabase = createServiceSupabase();
  const updated = await supabase
    .from("print_runs")
    .update({ status: "queued", lease_until: null, error: null, rows_done: 0 })
    .eq("id", printRunId)
    .select("id, job_id")
    .maybeSingle();
  throwIfSchemaMissing(updated.error);
  if (!updated.data) {
    throw new Error("Print run not found.");
  }
  await supabase
    .from("jobs")
    .update({ files_status: "generating" })
    .eq("id", updated.data.job_id);
  kickPrintWorker(printRunId);
}
