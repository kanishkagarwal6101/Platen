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

function bootDesigner(args: {
  product: ProductView;
  job: JobConfig;
  templates: DesignerTemplate[];
  initialDesign?: Design | null;
  rules: { safeMm: number; keepouts: ProductView["config"]["print"]["keepouts"] };
}): {
  design: Design;
  placeholders: Record<string, string>;
  templateId: string | null;
  artworkSource: "designer" | "upload";
  notice: string | null;
  panel: Panel;
} {
  const trim = {
    w: args.job.widthMm,
    h: args.job.heightMm,
    shape: args.job.shape,
    ...(args.job.shape === "rounded" ? { radius: 4 } : {}),
  };
  if (args.initialDesign) {
    return {
      design: args.initialDesign,
      placeholders: {},
      templateId: null,
      artworkSource: "designer",
      notice: null,
      panel: "tools",
    };
  }
  const draft = readLocalDraft();
  if (draft && draft.productSlug === args.product.slug) {
    const fitted = fitDesignToTrim(
      { ...draft.design, trim },
      { w: args.job.widthMm, h: args.job.heightMm, shape: args.job.shape },
      args.rules,
    );
    return {
      design: fitted.design,
      placeholders: draft.placeholders,
      templateId: draft.templateId,
      artworkSource: draft.artworkSource,
      notice:
        fitted.scaledIds.length > 0
          ? "Some elements were scaled to fit the current size."
          : null,
      panel: "tools",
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
      notice: null,
      panel: uploadOpen ? "upload" : "tools",
    };
  }
  return {
    design: emptyDesign(args.job, args.product),
    placeholders: {},
    templateId: null,
    artworkSource: "designer",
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
        rules,
      }),
    [initialDesign, job, product, rules, templates],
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
  const [notice, setNotice] = useState<string | null>(boot.notice);
  const [panel, setPanel] = useState<Panel>(boot.panel);
  const [assets, setAssets] = useState<Record<string, AssetPreview>>({});
  const [artworkSource, setArtworkSource] = useState<"designer" | "upload">(
    boot.artworkSource,
  );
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
      });
      setSaveState("saved");
    }, 1000);
    return () => {
      if (saveTimer.current) {
        window.clearTimeout(saveTimer.current);
      }
    };
  }, [artworkSource, design, job, placeholders, product.slug, templateId]);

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
    if (!signedIn) {
      const next = `/design/draft?product=${encodeURIComponent(product.slug)}`;
      router.push(`/signup?next=${encodeURIComponent(next)}`);
      return false;
    }
    if (!supabaseConfigured) {
      setNotice("Saving needs Supabase. The draft is still in this browser.");
      return false;
    }
    const checked = validateDesign(design, rules);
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
      router.push(`/design/${id}`);
      return true;
    }
    setNotice("Saved to your account.");
    return true;
  }

  async function createProof() {
    if (!jobId) {
      setNotice("Save the job before creating a proof.");
      return;
    }
    const saved = await persistJob();
    if (!saved) {
      return;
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
      return;
    }
    if (typeof body === "object" && body !== null && "proofId" in body) {
      router.push(`/proofs/${(body as { proofId: string }).proofId}`);
    }
  }

  async function onUpload(file: File, asLogo: boolean) {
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
      if (!asLogo) {
        setArtworkSource("upload");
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
      setUploadNote("Upload stored. Staff will check uploaded artwork.");
    }
    if (asLogo && inspected.assetId && inspected.widthPx && inspected.heightPx) {
      const url = inspected.previewPngBase64
        ? `data:image/png;base64,${inspected.previewPngBase64}`
        : URL.createObjectURL(file);
      placeLogo(inspected.assetId, url, inspected.widthPx, inspected.heightPx);
    }
    if (!asLogo) {
      setArtworkSource("upload");
    }
  }

  function placeLogo(assetId: string, url: string, widthPx: number, heightPx: number) {
    const safe = product.config.print.safeMm;
    const element: DesignElement = {
      id: newId(),
      name: "Logo",
      type: "image",
      assetId,
      x: safe + 4,
      y: safe + 4,
      w: 20,
      h: 20,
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

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-base">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/15 bg-surface px-4 py-3">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-muted">Designer</p>
          <h1 className="text-xl text-ink">{product.name}</h1>
          <p className="text-sm text-muted">
            {job.widthMm} × {job.heightMm} mm · {saveLabel}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/products/${product.slug}`}
            className="inline-flex h-11 items-center rounded-[3px] border border-ink/20 px-3 text-sm"
          >
            Size and price
          </Link>
          <button
            type="button"
            className="inline-flex h-11 items-center rounded-[3px] bg-accent px-3 text-sm font-medium text-white"
            onClick={() => void persistJob()}
          >
            {signedIn ? "Save job" : "Sign up to save"}
          </button>
          <Link
            href={`/proofs/preview?product=${encodeURIComponent(product.slug)}`}
            className="inline-flex h-11 items-center rounded-[3px] border border-ink/20 px-3 text-sm"
          >
            Preview proof
          </Link>
          {jobId ? (
            <button
              type="button"
              className="inline-flex h-11 items-center rounded-[3px] border border-ink/20 px-3 text-sm"
              onClick={() => void createProof()}
            >
              Create proof
            </button>
          ) : null}
          {signedIn ? (
            <Link
              href="/cart"
              className="inline-flex h-11 items-center rounded-[3px] border border-ink/20 px-3 text-sm"
            >
              Cart
            </Link>
          ) : null}
        </div>
      </header>

      {notice ? (
        <p className="border-b border-ink/15 bg-surface px-4 py-2 text-sm text-ink">
          {notice}
        </p>
      ) : null}

      <div className="grid min-h-0 flex-1 lg:grid-cols-[16rem_minmax(0,1fr)_18rem]">
        <aside className="hidden border-r border-ink/15 bg-surface p-3 lg:block">
          <LayerList
            design={design}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </aside>

        <section className="flex min-h-0 flex-col">
          <div className="flex-1 overflow-auto p-3">
            <KonvaCanvas
              design={design}
              layout={layoutResult?.ok ? layoutResult.layout : null}
              config={product.config}
              selectedId={selectedId}
              assets={assets}
              onSelect={setSelectedId}
              onChangeElement={replaceElement}
            />
            {layoutResult && !layoutResult.ok ? (
              <p className="mt-2 text-sm text-danger">
                {layoutResult.issues[0]?.message}
              </p>
            ) : null}
          </div>
          <nav className="flex gap-2 overflow-x-auto border-t border-ink/15 bg-surface p-2 lg:hidden">
            {(
              [
                ["tools", "Tools"],
                ["props", "Edit"],
                ["layers", "Layers"],
                ["templates", "Templates"],
                ["score", "Score"],
                ["upload", "Upload"],
                ["csv", "CSV"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`h-11 shrink-0 rounded-[3px] border px-3 text-sm ${
                  panel === id ? "border-accent text-accent" : "border-ink/20"
                }`}
                onClick={() => setPanel(id)}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="border-t border-ink/15 bg-surface p-3 lg:hidden">
            {panel === "tools" ? (
              <ToolButtons
                onAddText={addText}
                onAddShape={addShape}
                onUndo={undo}
                onRedo={redo}
                onDuplicate={duplicateSelected}
                onDelete={deleteSelected}
              />
            ) : null}
            {panel === "props" ? (
              <Properties
                selected={selected}
                mono={product.config.print.colourMode === "mono"}
                variableData={product.config.variableData}
                onChange={replaceElement}
              />
            ) : null}
            {panel === "layers" ? (
              <LayerList
                design={design}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            ) : null}
            {panel === "templates" ? (
              <TemplateList
                templates={templates}
                templateId={templateId}
                onApply={applyChosenTemplate}
              />
            ) : null}
            {panel === "score" ? (
              <ScorePanel score={score} onSelect={setSelectedId} />
            ) : null}
            {panel === "upload" ? (
              <UploadPanel
                signedIn={signedIn}
                note={uploadNote}
                onUpload={onUpload}
              />
            ) : null}
            {panel === "csv" && product.config.variableData ? (
              <CsvPanel
                design={design}
                productSlug={product.slug}
                jobId={jobId}
                signedIn={signedIn}
                supabaseConfigured={supabaseConfigured}
              />
            ) : null}
          </div>
        </section>

        <aside className="hidden border-l border-ink/15 bg-surface p-3 lg:block">
          <ToolButtons
            onAddText={addText}
            onAddShape={addShape}
            onUndo={undo}
            onRedo={redo}
            onDuplicate={duplicateSelected}
            onDelete={deleteSelected}
          />
          <div className="mt-4">
            <Properties
              selected={selected}
              mono={product.config.print.colourMode === "mono"}
              variableData={product.config.variableData}
              onChange={replaceElement}
            />
          </div>
          <div className="mt-4 flex gap-2">
            <button type="button" className="h-11 flex-1 border border-ink/20 text-sm" onClick={() => moveLayer(1)}>
              Bring forward
            </button>
            <button type="button" className="h-11 flex-1 border border-ink/20 text-sm" onClick={() => moveLayer(-1)}>
              Send back
            </button>
          </div>
          <div className="mt-4">
            <TemplateList
              templates={templates}
              templateId={templateId}
              onApply={applyChosenTemplate}
            />
          </div>
          <div className="mt-4">
            <ScorePanel score={score} onSelect={setSelectedId} />
          </div>
          <div className="mt-4">
            <UploadPanel
              signedIn={signedIn}
              note={uploadNote}
              onUpload={onUpload}
            />
          </div>
          {product.config.variableData ? (
            <div className="mt-4">
              <CsvPanel
                design={design}
                productSlug={product.slug}
                jobId={jobId}
                signedIn={signedIn}
                supabaseConfigured={supabaseConfigured}
              />
            </div>
          ) : null}
        </aside>
      </div>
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
      <button type="button" className="h-11 border border-ink/20 text-sm" onClick={onAddText}>
        Add text
      </button>
      <button type="button" className="h-11 border border-ink/20 text-sm" onClick={onAddShape}>
        Add shape
      </button>
      <button type="button" className="h-11 border border-ink/20 text-sm" onClick={onUndo}>
        Undo
      </button>
      <button type="button" className="h-11 border border-ink/20 text-sm" onClick={onRedo}>
        Redo
      </button>
      <button type="button" className="h-11 border border-ink/20 text-sm" onClick={onDuplicate}>
        Duplicate
      </button>
      <button type="button" className="h-11 border border-ink/20 text-sm" onClick={onDelete}>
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
      <h2 className="text-sm text-muted">Layers</h2>
      <ul className="mt-2 grid gap-1">
        {[...design.elements].reverse().map((element) => (
          <li key={element.id}>
            <button
              type="button"
              className={`flex h-11 w-full items-center rounded-[3px] border px-3 text-left text-sm ${
                selectedId === element.id ? "border-accent" : "border-ink/15"
              }`}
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
      <h2 className="text-sm text-muted">Templates</h2>
      <div className="mt-2 grid gap-2">
        {templates.map((template) => (
          <button
            key={template.id}
            type="button"
            className={`h-11 rounded-[3px] border px-3 text-left text-sm ${
              templateId === template.id ? "border-accent" : "border-ink/20"
            }`}
            onClick={() => onApply(template.id)}
          >
            {template.name}
          </button>
        ))}
      </div>
    </div>
  );
}

function Properties({
  selected,
  mono,
  variableData,
  onChange,
}: {
  selected: DesignElement | undefined;
  mono: boolean;
  variableData: boolean;
  onChange: (element: DesignElement) => void;
}) {
  if (!selected) {
    return <p className="text-sm text-muted">Select an element to edit it.</p>;
  }
  return (
    <div className="grid gap-3">
      <h2 className="text-sm text-muted">Properties</h2>
      {selected.type === "text" ? (
        <>
          <label className="text-sm text-muted">
            Text
            <textarea
              className="mt-1 min-h-20 w-full rounded-[3px] border border-ink/20 p-2 text-ink"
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
                className="mt-1 h-11 w-full rounded-[3px] border border-ink/20 px-2 text-ink"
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
              className="mt-1 h-11 w-full rounded-[3px] border border-ink/20 px-2"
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
          <label className="text-sm text-muted">
            Align
            <select
              className="mt-1 h-11 w-full rounded-[3px] border border-ink/20 px-2"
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
            className="mt-1 h-11 w-full"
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
      <h2 className="text-sm text-muted">Print readiness</h2>
      <p className="mt-1 text-2xl text-ink">{score.score} / 100</p>
      <ul className="mt-2 grid gap-2">
        {[...score.blockers, ...score.deductions].map((item, index) => (
          <li key={`${item.code}-${index}`} className="text-sm">
            <p className={item.blocker ? "text-danger" : "text-warn"}>
              {item.blocker ? "Blocks proof: " : `−${item.points}: `}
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
  note,
  onUpload,
}: {
  signedIn: boolean;
  note: string | null;
  onUpload: (file: File, asLogo: boolean) => Promise<void>;
}) {
  return (
    <div className="grid gap-3">
      <h2 className="text-sm text-muted">Upload</h2>
      <p className="text-sm text-muted">
        Logos: PNG, JPG, SVG. Artwork: PDF, SVG, AI, PNG, up to 25 MB.
        {signedIn ? "" : " Uploading needs an account."}
      </p>
      <label className="text-sm">
        Logo
        <input
          type="file"
          accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml"
          className="mt-1 block w-full text-sm"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              void onUpload(file, true);
            }
          }}
        />
      </label>
      <label className="text-sm">
        Artwork file
        <input
          type="file"
          accept=".pdf,.svg,.ai,.png,application/pdf,image/svg+xml,image/png"
          className="mt-1 block w-full text-sm"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              void onUpload(file, false);
            }
          }}
        />
      </label>
      {note ? <p className="text-sm text-ink">{note}</p> : null}
    </div>
  );
}
