"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DESIGNER_FONTS } from "@/core/fonts/catalogue";
import type { JobConfig } from "@/core/catalogue/job-config";
import { applyTemplate, placeholderTexts } from "@/core/layout/apply-template";
import type { Design, DesignElement, TextElement } from "@/core/layout/design";
import { layoutDesign } from "@/core/layout/layout-design";
import { clampElementPose, fitDesignToTrim } from "@/core/constraints/fit-element";
import { validateDesign } from "@/core/constraints/validate-design";
import { scoreDesign, type ImageAssetMeta } from "@/core/preflight/score-design";
import { editFitRules, TEXT_PT_LIMITS, TRACKING_LIMITS } from "@/core/fitting/fit-rules";
import { fitText } from "@/core/fitting/fit-text";
import type { FontMap } from "@/core/fitting/glyph-font";
import type { ProductView } from "@/lib/catalogue-view";
import { loadBrowserFontMap } from "@/lib/browser-fonts";
import { readLocalDraft, writeLocalDraft } from "@/lib/draft-storage";
import { KonvaCanvas } from "./konva-canvas";
import { CsvPanel } from "./csv-panel";

export type DesignerTemplate = {
  id: string;
  name: string;
  groupName: string;
  design: Design;
};

export type DesignerAppProps = {
  product: ProductView;
  job: JobConfig;
  templates: DesignerTemplate[];
  signedIn: boolean;
  supabaseConfigured: boolean;
  jobId?: string;
  initialDesign?: Design | null;
  /** Logos already placed in a saved design. */
  initialAssets?: Record<string, AssetPreview>;
  initialArtworkSource?: "designer" | "upload";
  initialArtworkId?: string | null;
  /** Set right after the first save, when the designer reopens on the saved item. */
  justSaved?: boolean;
};

type AssetPreview = { url: string; widthPx: number; heightPx: number };
type Panel = "tools" | "props" | "layers" | "templates" | "score" | "upload" | "csv";
type SaveState = "idle" | "saving" | "saved" | "error";

function newId(): string {
  return crypto.randomUUID();
}

function emptyDesign(job: JobConfig, product: ProductView): Design {
  return {
    schema: 1,
    trim: {
      w: job.widthMm,
      h: job.heightMm,
      shape: job.shape,
      ...(job.shape === "rounded" ? { radius: 4 } : {}),
    },
    background: {
      colour: product.config.print.colourMode === "mono" ? null : "#FFFFFF",
    },
    elements: [],
  };
}

const SAVED_NOTICE =
  "Saved to your cart. Next, get your proof and approve it before you pay.";
const UPLOAD_SAVED_NOTICE =
  "Saved to your cart. You can pay now. We check your file, then email you a proof to approve.";

function assetUrl(assetId: string): string {
  return `/api/v1/assets/${assetId}/image`;
}

function bootDesigner(args: {
  product: ProductView;
  job: JobConfig;
  templates: DesignerTemplate[];
  initialDesign?: Design | null;
  initialAssets?: Record<string, AssetPreview>;
  initialArtworkSource?: "designer" | "upload";
  initialArtworkId?: string | null;
  isSavedJob: boolean;
  rules: { safeMm: number; keepouts: ProductView["config"]["print"]["keepouts"] };
}): {
  design: Design;
  placeholders: Record<string, string>;
  templateId: string | null;
  artworkSource: "designer" | "upload";
  artworkId: string | null;
  assets: Record<string, AssetPreview>;
  notice: string | null;
  panel: Panel;
} {
  const trim = {
    w: args.job.widthMm,
    h: args.job.heightMm,
    shape: args.job.shape,
    ...(args.job.shape === "rounded" ? { radius: 4 } : {}),
  };
  if (args.initialDesign || args.isSavedJob) {
    const uploaded = args.initialArtworkSource === "upload";
    return {
      design: args.initialDesign ?? emptyDesign(args.job, args.product),
      placeholders: {},
      templateId: null,
      artworkSource: uploaded ? "upload" : "designer",
      artworkId: args.initialArtworkId ?? null,
      assets: args.initialAssets ?? {},
      notice: null,
      panel: uploaded ? "upload" : "tools",
    };
  }
  const draft = readLocalDraft();
  if (draft && draft.productSlug === args.product.slug) {
    const fitted = fitDesignToTrim(
      { ...draft.design, trim },
      { w: args.job.widthMm, h: args.job.heightMm, shape: args.job.shape },
      args.rules,
    );
    const uploaded = draft.artworkSource === "upload" && Boolean(draft.artworkAssetId);
    // The file was checked against the old size, so it has to be sent again.
    const resized =
      uploaded &&
      (draft.job.widthMm !== args.job.widthMm || draft.job.heightMm !== args.job.heightMm);
    const keepUpload = uploaded && !resized;
    const assets: Record<string, AssetPreview> = {};
    for (const [id, size] of Object.entries(draft.assets ?? {})) {
      if (!id.startsWith("local-")) {
        assets[id] = { ...size, url: assetUrl(id) };
      }
    }
    return {
      design: fitted.design,
      placeholders: draft.placeholders,
      templateId: draft.templateId,
      artworkSource: keepUpload ? "upload" : "designer",
      artworkId: keepUpload ? (draft.artworkAssetId ?? null) : null,
      assets,
      notice: resized
        ? "The size changed, so upload your artwork again at the new size."
        : fitted.scaledIds.length > 0
          ? "Some elements were scaled to fit the current size."
          : null,
      panel: uploaded ? "upload" : "tools",
    };
  }
  const uploadOpen =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("upload") === "1";
  const first = args.templates[0];
  if (first) {
    const applied = applyTemplate(first.design, trim, args.product.config.print.safeMm);
    return {
      design: applied,
      placeholders: placeholderTexts(applied),
      templateId: first.id,
      artworkSource: "designer",
      artworkId: null,
      assets: {},
      notice: null,
      panel: uploadOpen ? "upload" : "tools",
    };
  }
  return {
    design: emptyDesign(args.job, args.product),
    placeholders: {},
    templateId: null,
    artworkSource: "designer",
    artworkId: null,
    assets: {},
    notice: null,
    panel: uploadOpen ? "upload" : "tools",
  };
}

export function DesignerApp({
  product,
  job,
  templates,
  signedIn,
  supabaseConfigured,
  jobId,
  initialDesign,
  initialAssets,
  initialArtworkSource,
  initialArtworkId,
  justSaved = false,
}: DesignerAppProps) {
  const router = useRouter();
  const [fonts, setFonts] = useState<FontMap | null>(null);
  const [fontError, setFontError] = useState<string | null>(null);
  const rules = useMemo(
    () => ({
      safeMm: product.config.print.safeMm,
      keepouts: product.config.print.keepouts,
    }),
    [product.config.print.keepouts, product.config.print.safeMm],
  );
  const boot = useMemo(
    () =>
      bootDesigner({
        product,
        job,
        templates,
        initialDesign,
        initialAssets,
        initialArtworkSource,
        initialArtworkId,
        isSavedJob: Boolean(jobId),
        rules,
      }),
    [
      initialArtworkId,
      initialArtworkSource,
      initialAssets,
      initialDesign,
      job,
      jobId,
      product,
      rules,
      templates,
    ],
  );
  const [design, setDesign] = useState<Design>(boot.design);
  const [placeholders, setPlaceholders] = useState<Record<string, string>>(
    boot.placeholders,
  );
  const [templateId, setTemplateId] = useState<string | null>(boot.templateId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [history, setHistory] = useState<Design[]>([]);
  const [future, setFuture] = useState<Design[]>([]);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [notice, setNotice] = useState<string | null>(
    justSaved
      ? boot.artworkSource === "upload"
        ? UPLOAD_SAVED_NOTICE
        : SAVED_NOTICE
      : boot.notice,
  );
  const [saving, setSaving] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [panel, setPanel] = useState<Panel>(boot.panel);
  const [assets, setAssets] = useState<Record<string, AssetPreview>>(boot.assets);
  const [artworkSource, setArtworkSource] = useState<"designer" | "upload">(
    boot.artworkSource,
  );
  const [artworkId, setArtworkId] = useState<string | null>(boot.artworkId);
  const [uploading, setUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const saveTimer = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadBrowserFontMap()
      .then((map) => {
        if (!cancelled) {
          setFonts(map);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFontError("Could not load the designer fonts.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const commit = useCallback((next: Design) => {
    setDesign((current) => {
      setHistory((stack) => [...stack.slice(-40), current]);
      setFuture([]);
      return next;
    });
    setSaveState("saving");
  }, []);

  useEffect(() => {
    if (saveTimer.current) {
      window.clearTimeout(saveTimer.current);
    }
    saveTimer.current = window.setTimeout(() => {
      writeLocalDraft({
        productSlug: product.slug,
        job,
        design,
        placeholders,
        artworkSource,
        templateId,
        artworkAssetId: artworkId,
        assets: Object.fromEntries(
          Object.entries(assets).map(([id, asset]) => [
            id,
            { widthPx: asset.widthPx, heightPx: asset.heightPx },
          ]),
        ),
      });
      setSaveState("saved");
    }, 1000);
    return () => {
      if (saveTimer.current) {
        window.clearTimeout(saveTimer.current);
      }
    };
  }, [artworkId, artworkSource, assets, design, job, placeholders, product.slug, templateId]);

  const layoutResult = fonts
    ? layoutDesign({
        design,
        fonts,
        print: {
          bleedMm: product.config.print.bleedMm,
          colourMode: product.config.print.colourMode,
        },
      })
    : null;

  const assetMeta: Record<string, ImageAssetMeta> = {};
  for (const [id, preview] of Object.entries(assets)) {
    assetMeta[id] = { widthPx: preview.widthPx, heightPx: preview.heightPx };
  }

  const score = fonts
    ? scoreDesign({
        design,
        fonts,
        rules: { ...rules, dpi: product.config.print.dpi },
        assets: assetMeta,
        placeholders,
      })
    : null;

  const selected = design.elements.find((element) => element.id === selectedId);

  function replaceElement(next: DesignElement) {
    const previous = design.elements.find((element) => element.id === next.id);
    const clamped = previous
      ? clampElementPose(previous, next, design.trim, rules)
      : next;
    commit({
      ...design,
      elements: design.elements.map((element) =>
        element.id === clamped.id ? clamped : element,
      ),
    });
  }

  function addText() {
    const safe = product.config.print.safeMm;
    const colour =
      product.config.print.colourMode === "mono" ? "#000000" : "#16191A";
    const element: TextElement = {
      id: newId(),
      name: "Text",
      type: "text",
      text: "TEXT",
      x: safe + 4,
      y: safe + 4,
      w: Math.max(20, job.widthMm - safe * 2 - 8),
      h: 16,
      rotation: 0,
      fontId: "jost-bold",
      colour,
      align: "centre",
      fit: { minPt: 8, maxPt: 48, tracking: 0, minTracking: -0.04 },
    };
    commit({ ...design, elements: [...design.elements, element] });
    setSelectedId(element.id);
    setPanel("props");
  }

  function addShape() {
    const safe = product.config.print.safeMm;
    const element: DesignElement = {
      id: newId(),
      name: "Shape",
      type: "shape",
      kind: "rect",
      colour: product.config.print.colourMode === "mono" ? "#000000" : "#16191A",
      x: safe + 6,
      y: safe + 6,
      w: 20,
      h: 20,
      rotation: 0,
    };
    commit({ ...design, elements: [...design.elements, element] });
    setSelectedId(element.id);
  }

  function applyChosenTemplate(id: string) {
    const template = templates.find((row) => row.id === id);
    if (!template) {
      return;
    }
    const applied = applyTemplate(
      template.design,
      { w: job.widthMm, h: job.heightMm, shape: job.shape },
      product.config.print.safeMm,
    );
    commit(applied);
    setPlaceholders(placeholderTexts(applied));
    setTemplateId(id);
    setSelectedId(null);
  }

  function undo() {
    const previous = history[history.length - 1];
    if (!previous) {
      return;
    }
    setFuture((stack) => [design, ...stack]);
    setHistory((stack) => stack.slice(0, -1));
    setDesign(previous);
  }

  function redo() {
    const next = future[0];
    if (!next) {
      return;
    }
    setHistory((stack) => [...stack, design]);
    setFuture((stack) => stack.slice(1));
    setDesign(next);
  }

  function duplicateSelected() {
    if (!selected) {
      return;
    }
    const copy = {
      ...selected,
      id: newId(),
      name: `${selected.name} copy`,
      x: selected.x + 2,
      y: selected.y + 2,
    };
    commit({ ...design, elements: [...design.elements, copy] });
    setSelectedId(copy.id);
  }

  function deleteSelected() {
    if (!selected) {
      return;
    }
    commit({
      ...design,
      elements: design.elements.filter((element) => element.id !== selected.id),
    });
    setSelectedId(null);
  }

  function moveLayer(direction: -1 | 1) {
    if (!selected) {
      return;
    }
    const index = design.elements.findIndex((element) => element.id === selected.id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= design.elements.length) {
      return;
    }
    const elements = [...design.elements];
    const [removed] = elements.splice(index, 1);
    if (!removed) {
      return;
    }
    elements.splice(nextIndex, 0, removed);
    commit({ ...design, elements });
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!selected || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }
      const step = event.shiftKey ? 10 : 1;
      let dx = 0;
      let dy = 0;
      if (event.key === "ArrowLeft") dx = -step;
      if (event.key === "ArrowRight") dx = step;
      if (event.key === "ArrowUp") dy = -step;
      if (event.key === "ArrowDown") dy = step;
      if (dx === 0 && dy === 0) {
        return;
      }
      event.preventDefault();
      replaceElement({ ...selected, x: selected.x + dx, y: selected.y + dy });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function persistJob(): Promise<boolean> {
    // A save takes a few seconds; a second click would add a second cart item.
    if (saving) {
      return false;
    }
    setSaving(true);
    try {
      return await saveJob();
    } catch {
      setNotice("Could not save. Check your connection and try again.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveJob(): Promise<boolean> {
    if (!signedIn) {
      const next = `/design/draft?product=${encodeURIComponent(product.slug)}`;
      router.push(`/signup?next=${encodeURIComponent(next)}`);
      return false;
    }
    if (!supabaseConfigured) {
      setNotice("Saving needs Supabase. The draft is still in this browser.");
      return false;
    }
    // An uploaded file is printed as it is, so the canvas design is not checked.
    const checked =
      artworkSource === "upload" ? { ok: true } : validateDesign(design, rules);
    if (!checked.ok) {
      setNotice("This design cannot be printed. Move elements back into the safe area.");
      return false;
    }
    const payload = {
      productSlug: product.slug,
      widthMm: job.widthMm,
      heightMm: job.heightMm,
      quantity: job.quantity,
      materialId: job.materialId,
      optionIds: job.optionIds,
      shape: job.shape,
      artworkSource,
      design,
      placeholders,
      ...(artworkSource === "upload" && artworkId ? { artworkAssetId: artworkId } : {}),
    };
    const response = await fetch(jobId ? `/api/v1/jobs/${jobId}` : "/api/v1/jobs", {
      method: jobId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body: unknown = await response.json();
    if (!response.ok) {
      const message =
        typeof body === "object" &&
        body !== null &&
        "error" in body &&
        typeof (body as { error?: { message?: string } }).error?.message === "string"
          ? (body as { error: { message: string } }).error.message
          : "Could not save the job.";
      setNotice(message);
      return false;
    }
    if (!jobId && typeof body === "object" && body !== null && "jobId" in body) {
      const id = (body as { jobId: string }).jobId;
      router.push(`/design/${id}?saved=1`);
      return true;
    }
    setNotice(artworkSource === "upload" ? UPLOAD_SAVED_NOTICE : SAVED_NOTICE);
    return true;
  }

  async function createProof() {
    if (preparing) {
      return;
    }
    // Stays busy through navigation: rendering takes several seconds.
    setPreparing(true);
    try {
      if (!(await openProof())) {
        setPreparing(false);
      }
    } catch {
      setNotice("Could not create the proof. Check your connection and try again.");
      setPreparing(false);
    }
  }

  async function openProof(): Promise<boolean> {
    if (!jobId) {
      setNotice("Save to your cart before asking for a proof.");
      return false;
    }
    const saved = await persistJob();
    if (!saved) {
      return false;
    }
    const response = await fetch(`/api/v1/jobs/${jobId}/proofs`, { method: "POST" });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message =
        typeof body === "object" &&
        body !== null &&
        "error" in body &&
        typeof (body as { error?: { message?: string } }).error?.message === "string"
          ? (body as { error: { message: string } }).error.message
          : "Could not create the proof.";
      setNotice(message);
      return false;
    }
    if (typeof body === "object" && body !== null && "proofId" in body) {
      router.push(`/proofs/${(body as { proofId: string }).proofId}`);
      return true;
    }
    return false;
  }

  async function onUpload(file: File, asLogo: boolean) {
    if (uploading) {
      return;
    }
    setUploading(true);
    setUploadNote(asLogo ? "Adding your logo…" : "Uploading and checking your file…");
    try {
      await sendUpload(file, asLogo);
    } catch {
      setUploadNote("The upload did not finish. Check your connection and try again.");
    } finally {
      setUploading(false);
    }
  }

  async function sendUpload(file: File, asLogo: boolean) {
    if (!signedIn) {
      const next = `/design/draft?product=${encodeURIComponent(product.slug)}`;
      router.push(`/signup?next=${encodeURIComponent(next)}`);
      return;
    }
    if (!supabaseConfigured) {
      const form = new FormData();
      form.set("file", file);
      form.set("productSlug", product.slug);
      form.set("widthMm", String(job.widthMm));
      form.set("heightMm", String(job.heightMm));
      form.set("asLogo", asLogo ? "true" : "false");
      const response = await fetch("/api/v1/uploads/preview", {
        method: "POST",
        body: form,
      });
      const body = (await response.json()) as {
        stored?: boolean;
        message?: string;
        previewPngBase64?: string | null;
        widthPx?: number | null;
        heightPx?: number | null;
        manualProof?: boolean;
        error?: { message?: string };
      };
      if (!response.ok) {
        setUploadNote(body.error?.message ?? "Could not preview that file.");
        return;
      }
      setUploadNote(
        body.message ??
          "This preview is local only. The file was not stored.",
      );
      if (asLogo && body.widthPx && body.heightPx) {
        const url = body.previewPngBase64
          ? `data:image/png;base64,${body.previewPngBase64}`
          : URL.createObjectURL(file);
        placeLogo(`local-${newId()}`, url, body.widthPx, body.heightPx);
      }
      return;
    }

    const start = await fetch("/api/v1/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: asLogo ? "logo" : "artwork", bytes: file.size, jobId }),
    });
    const started = (await start.json()) as {
      signedUrl?: string;
      path?: string;
      error?: { message?: string };
    };
    if (!start.ok || !started.signedUrl || !started.path) {
      setUploadNote(started.error?.message ?? "Could not start the upload.");
      return;
    }
    const put = await fetch(started.signedUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type || "application/octet-stream" },
      body: file,
    });
    if (!put.ok) {
      setUploadNote("The file did not reach storage.");
      return;
    }
    const inspect = await fetch("/api/v1/uploads/inspect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: started.path,
        productSlug: product.slug,
        widthMm: job.widthMm,
        heightMm: job.heightMm,
        asLogo,
        jobId,
      }),
    });
    const inspected = (await inspect.json()) as {
      assetId?: string;
      previewPngBase64?: string | null;
      widthPx?: number | null;
      heightPx?: number | null;
      manualProof?: boolean;
      issues?: { message: string }[];
      error?: { message?: string };
    };
    if (!inspect.ok) {
      setUploadNote(inspected.error?.message ?? "The upload failed preflight.");
      return;
    }
    if (inspected.manualProof) {
      setUploadNote(
        "This Illustrator file needs a manual staff proof. It was stored, and staff will check it.",
      );
    } else if (inspected.issues && inspected.issues.length > 0) {
      setUploadNote(inspected.issues.map((issue) => issue.message).join(" "));
    } else {
      setUploadNote(asLogo ? "Logo added." : "Your file passed our first check.");
    }
    if (asLogo && inspected.assetId && inspected.widthPx && inspected.heightPx) {
      placeLogo(
        inspected.assetId,
        assetUrl(inspected.assetId),
        inspected.widthPx,
        inspected.heightPx,
      );
    }
    if (!asLogo && inspected.assetId) {
      setArtworkId(inspected.assetId);
      setArtworkSource("upload");
      setPanel("upload");
    }
  }

  function placeLogo(assetId: string, url: string, widthPx: number, heightPx: number) {
    const safe = product.config.print.safeMm;
    // Fit a 20 mm box, smaller on small pieces, without squashing the logo.
    const boxMm = Math.min(20, (job.widthMm - safe * 2) / 2, (job.heightMm - safe * 2) / 2);
    const scale = boxMm / Math.max(widthPx, heightPx);
    const element: DesignElement = {
      id: newId(),
      name: "Logo",
      type: "image",
      assetId,
      x: (job.widthMm - widthPx * scale) / 2,
      y: (job.heightMm - heightPx * scale) / 2,
      w: widthPx * scale,
      h: heightPx * scale,
      rotation: 0,
    };
    setAssets((current) => ({
      ...current,
      [assetId]: { url, widthPx, heightPx },
    }));
    commit({ ...design, elements: [...design.elements, element] });
    setSelectedId(element.id);
  }

  const saveLabel =
    saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : "Draft";

  if (fontError) {
    return <p className="px-4 py-10 text-danger">{fontError}</p>;
  }
  if (!fonts) {
    return <p className="px-4 py-10 text-muted">Loading fonts…</p>;
  }

  // One definition per panel: desktop shows them side by side, phones one at a time.
  const tools = (
    <ToolButtons
      onAddText={addText}
      onAddShape={addShape}
      onUndo={undo}
      onRedo={redo}
      onDuplicate={duplicateSelected}
      onDelete={deleteSelected}
    />
  );
  const properties = (
    <Properties
      selected={selected}
      fonts={fonts}
      mono={product.config.print.colourMode === "mono"}
      variableData={product.config.variableData}
      onChange={replaceElement}
    />
  );
  const layers = (
    <div>
      <LayerList design={design} selectedId={selectedId} onSelect={setSelectedId} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-glass px-3" onClick={() => moveLayer(1)}>
          Forward
        </button>
        <button type="button" className="btn btn-glass px-3" onClick={() => moveLayer(-1)}>
          Back
        </button>
      </div>
    </div>
  );
  const templateList = (
    <TemplateList
      templates={templates}
      templateId={templateId}
      onApply={applyChosenTemplate}
    />
  );
  const readiness = <ScorePanel score={score} onSelect={setSelectedId} />;
  const upload = (
    <UploadPanel
      signedIn={signedIn}
      busy={uploading}
      note={uploadNote}
      artworkOnly={artworkSource === "upload"}
      onUpload={onUpload}
    />
  );
  const csv = product.config.variableData ? (
    <CsvPanel
      design={design}
      productSlug={product.slug}
      jobId={jobId}
      signedIn={signedIn}
      supabaseConfigured={supabaseConfigured}
    />
  ) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-3">
      <header className="glass flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <div>
          <h1 className="text-2xl text-ink">{product.name}</h1>
          <p className="text-sm text-muted">
            {job.widthMm} × {job.heightMm} mm · {saveLabel}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/products/${product.slug}`}
            className="btn btn-glass"
          >
            Size and price
          </Link>
          <button
            type="button"
            className={jobId ? "btn btn-glass" : "btn btn-primary"}
            disabled={saving || preparing}
            onClick={() => void persistJob()}
          >
            {saving && !preparing
              ? "Saving…"
              : !signedIn
                ? "Sign up to save"
                : jobId
                  ? "Save changes"
                  : "Save to cart"}
          </button>
          {artworkSource === "designer" ? (
            <Link
              href={`/proofs/preview?product=${encodeURIComponent(product.slug)}`}
              className="btn btn-glass"
            >
              Preview proof
            </Link>
          ) : null}
          {jobId && artworkSource === "designer" ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={saving || preparing}
              onClick={() => void createProof()}
            >
              {preparing ? "Preparing proof…" : "Get my proof"}
            </button>
          ) : null}
          {signedIn ? (
            <Link
              href="/cart"
              className={
                jobId && artworkSource === "upload" ? "btn btn-primary" : "btn btn-glass"
              }
            >
              Cart
            </Link>
          ) : null}
        </div>
      </header>

      {notice ? (
        <p role="status" className="glass px-5 py-3 text-sm text-ink">
          {notice}
        </p>
      ) : null}

      {artworkSource === "upload" ? (
        <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <UploadedArtwork
            key={artworkId ?? "none"}
            artworkId={artworkId}
            widthMm={job.widthMm}
            heightMm={job.heightMm}
          />
          <aside className="glass flex flex-col gap-6 p-5">
            <div>
              <h2 className="text-lg text-ink">What happens next</h2>
              <ol className="mt-2 grid list-decimal gap-1 pl-5 text-sm text-muted">
                <li>Save to your cart and pay.</li>
                <li>We check your file.</li>
                <li>You get a proof by email and approve it.</li>
                <li>We print it.</li>
              </ol>
            </div>
            {upload}
            <button
              type="button"
              className="btn btn-glass"
              onClick={() => {
                setArtworkSource("designer");
                setPanel("tools");
                setUploadNote(null);
                // It may still say "You can pay now", which is only true of an upload.
                setNotice(null);
              }}
            >
              Design it here instead
            </button>
          </aside>
        </div>
      ) : (
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[17rem_minmax(0,1fr)_18rem]">
        <aside className="glass hidden min-h-0 flex-col gap-6 overflow-y-auto p-4 lg:flex">
          {tools}
          {templateList}
          {upload}
          {csv}
        </aside>

        <section className="flex min-h-0 min-w-0 flex-col gap-3">
          <div className="glass relative min-h-0 p-3 lg:flex-1">
            <KonvaCanvas
              design={design}
              layout={layoutResult?.ok ? layoutResult.layout : null}
              config={product.config}
              selectedId={selectedId}
              assets={assets}
              onSelect={setSelectedId}
              onChangeElement={replaceElement}
            />
          </div>
          {layoutResult && !layoutResult.ok ? (
            <p className="glass px-4 py-3 text-sm text-danger" role="alert">
              {layoutResult.issues[0]?.message}
            </p>
          ) : null}
          <nav
            aria-label="Design panels"
            className="glass scroll-quiet flex gap-1 overflow-x-auto p-1.5 lg:hidden"
          >
            {(
              [
                ["tools", "Add"],
                ["props", "Edit"],
                ["templates", "Templates"],
                ["upload", "Upload"],
                ["layers", "Layers"],
                ["score", "Print check"],
                ["csv", "CSV list"],
              ] as const
            )
              .filter(([id]) => id !== "csv" || product.config.variableData)
              .map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={panel === id}
                  className="tab min-h-11"
                  onClick={() => setPanel(id)}
                >
                  {label}
                </button>
              ))}
          </nav>
          <div className="glass p-4 lg:hidden">
            {panel === "tools" ? tools : null}
            {panel === "props" ? properties : null}
            {panel === "layers" ? layers : null}
            {panel === "templates" ? templateList : null}
            {panel === "score" ? readiness : null}
            {panel === "upload" ? upload : null}
            {panel === "csv" ? csv : null}
          </div>
        </section>

        <aside className="glass hidden min-h-0 flex-col gap-6 overflow-y-auto p-4 lg:flex">
          {readiness}
          {properties}
          {layers}
        </aside>
      </div>
      )}
    </div>
  );
}

function ToolButtons({
  onAddText,
  onAddShape,
  onUndo,
  onRedo,
  onDuplicate,
  onDelete,
}: {
  onAddText: () => void;
  onAddShape: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" className="btn btn-glass" onClick={onAddText}>
        Add text
      </button>
      <button type="button" className="btn btn-glass" onClick={onAddShape}>
        Add shape
      </button>
      <button type="button" className="btn btn-glass" onClick={onUndo}>
        Undo
      </button>
      <button type="button" className="btn btn-glass" onClick={onRedo}>
        Redo
      </button>
      <button type="button" className="btn btn-glass" onClick={onDuplicate}>
        Duplicate
      </button>
      <button type="button" className="btn btn-glass" onClick={onDelete}>
        Delete
      </button>
    </div>
  );
}

function LayerList({
  design,
  selectedId,
  onSelect,
}: {
  design: Design;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div>
      <h2 className="text-lg text-ink">Layers</h2>
      <ul className="mt-2 grid gap-1">
        {[...design.elements].reverse().map((element) => (
          <li key={element.id}>
            <button
              type="button"
              aria-pressed={selectedId === element.id}
              className="choice w-full text-left"
              onClick={() => onSelect(element.id)}
            >
              {element.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TemplateList({
  templates,
  templateId,
  onApply,
}: {
  templates: DesignerTemplate[];
  templateId: string | null;
  onApply: (id: string) => void;
}) {
  return (
    <div>
      <h2 className="text-lg text-ink">Templates</h2>
      <div className="mt-2 grid gap-2">
        {templates.map((template) => (
          <button
            key={template.id}
            type="button"
            aria-pressed={templateId === template.id}
            className="choice text-left"
            onClick={() => onApply(template.id)}
          >
            {template.name}
          </button>
        ))}
      </div>
    </div>
  );
}

function UploadedArtwork({
  artworkId,
  widthMm,
  heightMm,
}: {
  artworkId: string | null;
  widthMm: number;
  heightMm: number;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <section className="glass grid min-h-64 place-items-center p-4">
      {artworkId && !failed ? (
        // Served by our own account-checked route, already sized by the server.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={assetUrl(artworkId)}
          alt={`Your uploaded artwork for a ${widthMm} by ${heightMm} millimetre item`}
          className="max-h-[60vh] w-auto max-w-full bg-white"
          onError={() => setFailed(true)}
        />
      ) : (
        <p className="max-w-sm text-center text-muted">
          {artworkId
            ? "Your file is stored, but it cannot be shown here. We prepare its proof by hand."
            : "Upload your artwork file to continue."}
        </p>
      )}
    </section>
  );
}

/** Commits when the customer leaves the field, so half-typed numbers do nothing. */
function NumberField({
  label,
  value,
  min,
  max,
  step,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  function commit() {
    const next = Number(draft);
    if (draft !== null && draft.trim() !== "" && Number.isFinite(next) && next !== value) {
      onCommit(next);
    }
    setDraft(null);
  }
  return (
    <label className="text-sm text-muted">
      {label}
      <input
        type="number"
        inputMode="decimal"
        className="field mt-1 w-full"
        min={min}
        max={max}
        step={step}
        value={draft ?? String(value)}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            commit();
          }
        }}
      />
    </label>
  );
}

function TextSizeFields({
  element,
  fonts,
  onChange,
}: {
  element: TextElement;
  fonts: FontMap;
  onChange: (element: DesignElement) => void;
}) {
  const font = fonts[element.fontId];
  const fitted = font
    ? fitText({
        text: element.text,
        font,
        boxWidthMm: element.w,
        boxHeightMm: element.h,
        ...element.fit,
      })
    : null;
  const edit = (change: Parameters<typeof editFitRules>[1]) =>
    onChange({ ...element, fit: editFitRules(element.fit, change) });
  return (
    <fieldset className="grid gap-3">
      <legend className="sr-only">Text size</legend>
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          key={`${element.id}-max`}
          label="Size (pt)"
          value={element.fit.maxPt}
          min={TEXT_PT_LIMITS.min}
          max={TEXT_PT_LIMITS.max}
          step={1}
          onCommit={(maxPt) => edit({ maxPt })}
        />
        <NumberField
          key={`${element.id}-min`}
          label="Smallest (pt)"
          value={element.fit.minPt}
          min={TEXT_PT_LIMITS.min}
          max={TEXT_PT_LIMITS.max}
          step={1}
          onCommit={(minPt) => edit({ minPt })}
        />
      </div>
      <p className="text-sm text-muted">
        {fitted?.ok
          ? `Prints at ${Number(fitted.sizePt.toFixed(1))} pt. ${
              fitted.sizePt + 0.05 < element.fit.maxPt
                ? "It was shrunk to fit its box. Make the box bigger for larger text."
                : "Long text shrinks to fit its box."
            }`
          : "This text does not fit. Make the box bigger or lower the smallest size."}
      </p>
      <label className="text-sm text-muted">
        Letter spacing: {Math.round(element.fit.tracking * 100)}%
        <input
          type="range"
          className="mt-1 w-full"
          min={TRACKING_LIMITS.min}
          max={TRACKING_LIMITS.max}
          step={0.01}
          value={element.fit.tracking}
          onChange={(event) => edit({ tracking: Number(event.target.value) })}
        />
      </label>
    </fieldset>
  );
}

function Properties({
  selected,
  fonts,
  mono,
  variableData,
  onChange,
}: {
  selected: DesignElement | undefined;
  fonts: FontMap;
  mono: boolean;
  variableData: boolean;
  onChange: (element: DesignElement) => void;
}) {
  if (!selected) {
    return <p className="text-sm text-muted">Select an element to edit it.</p>;
  }
  return (
    <div className="grid gap-3">
      <h2 className="text-lg text-ink">Properties</h2>
      {selected.type === "text" ? (
        <>
          <label className="text-sm text-muted">
            Text
            <textarea
              className="mt-1 min-h-20 w-full field"
              value={selected.text}
              onChange={(event) =>
                onChange({ ...selected, text: event.target.value })
              }
            />
          </label>
          {variableData ? (
            <label className="text-sm text-muted">
              CSV field
              <input
                className="mt-1 field w-full"
                value={selected.field ?? ""}
                placeholder="number"
                onChange={(event) => {
                  const field = event.target.value.trim();
                  onChange({
                    ...selected,
                    field: field.length > 0 ? field : undefined,
                  });
                }}
              />
            </label>
          ) : null}
          <label className="text-sm text-muted">
            Font
            <select
              className="mt-1 field w-full"
              value={selected.fontId}
              onChange={(event) =>
                onChange({ ...selected, fontId: event.target.value })
              }
            >
              {DESIGNER_FONTS.map((font) => (
                <option key={font.id} value={font.id}>
                  {font.label}
                </option>
              ))}
            </select>
          </label>
          <TextSizeFields element={selected} fonts={fonts} onChange={onChange} />
          <label className="text-sm text-muted">
            Align
            <select
              className="mt-1 field w-full"
              value={selected.align}
              onChange={(event) =>
                onChange({
                  ...selected,
                  align: event.target.value as TextElement["align"],
                })
              }
            >
              <option value="left">Left</option>
              <option value="centre">Centre</option>
              <option value="right">Right</option>
            </select>
          </label>
        </>
      ) : null}
      {selected.type === "text" || selected.type === "shape" ? (
        <label className="text-sm text-muted">
          Colour
          <input
            type="color"
            className="field mt-1 h-11 w-full p-1"
            disabled={mono}
            value={mono ? "#000000" : selected.colour}
            onChange={(event) =>
              onChange({ ...selected, colour: event.target.value.toUpperCase() })
            }
          />
        </label>
      ) : null}
      <label className="text-sm text-muted">
        Rotation
        <input
          type="range"
          min={-180}
          max={180}
          className="mt-1 w-full"
          value={selected.rotation}
          onChange={(event) =>
            onChange({ ...selected, rotation: Number(event.target.value) })
          }
        />
      </label>
    </div>
  );
}

function ScorePanel({
  score,
  onSelect,
}: {
  score: ReturnType<typeof scoreDesign> | null;
  onSelect: (id: string) => void;
}) {
  if (!score) {
    return null;
  }
  return (
    <div>
      <h2 className="text-lg text-ink">Print readiness</h2>
      <p className="mt-1 text-2xl text-ink">{score.score} / 100</p>
      <ul className="mt-2 grid gap-2">
        {[...score.blockers, ...score.deductions].map((item, index) => (
          <li key={`${item.code}-${index}`} className="text-sm">
            <p className={item.blocker ? "text-danger" : "text-warn"}>
              {item.blocker ? "Fix before printing: " : `−${item.points}: `}
              {item.message}
            </p>
            {item.elementId ? (
              <button
                type="button"
                className="mt-1 text-ink underline"
                onClick={() => onSelect(item.elementId ?? "")}
              >
                Select element
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function UploadPanel({
  signedIn,
  busy,
  note,
  artworkOnly,
  onUpload,
}: {
  signedIn: boolean;
  busy: boolean;
  note: string | null;
  artworkOnly: boolean;
  onUpload: (file: File, asLogo: boolean) => Promise<void>;
}) {
  return (
    <div className="grid gap-3">
      <h2 className="text-lg text-ink">
        {artworkOnly ? "Replace your file" : "Upload"}
      </h2>
      <p className="text-sm text-muted">
        {artworkOnly ? "" : "Logos: PNG, JPG, SVG. "}
        Finished artwork: PDF, SVG, AI, PNG, up to 25 MB.
        {signedIn ? "" : " Uploading needs an account."}
      </p>
      {artworkOnly ? null : (
      <label className="text-sm">
        Logo
        <input
          type="file"
          disabled={busy}
          accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml"
          className="mt-1 block w-full text-sm"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              void onUpload(file, true);
            }
            // Lets the same file be chosen again after a fix.
            event.target.value = "";
          }}
        />
      </label>
      )}
      <label className="text-sm">
        Artwork file
        <input
          type="file"
          disabled={busy}
          accept=".pdf,.svg,.ai,.png,application/pdf,image/svg+xml,image/png"
          className="mt-1 block w-full text-sm"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              void onUpload(file, false);
            }
            event.target.value = "";
          }}
        />
      </label>
      {note ? (
        <p role="status" className="text-sm text-ink">
          {note}
        </p>
      ) : null}
    </div>
  );
}
