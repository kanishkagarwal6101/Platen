"use client";

import { useMemo, useSyncExternalStore } from "react";
import { CsvPanel } from "@/components/designer/csv-panel";
import { DRAFT_STORAGE_KEY, draftSchema, type LocalDraft } from "@/lib/draft-storage";

function subscribe() {
  return () => {};
}

function getDraftRaw(): string {
  return window.localStorage.getItem(DRAFT_STORAGE_KEY) ?? "";
}

function getServerDraftRaw(): string {
  return "";
}

function parseDraft(raw: string): LocalDraft | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed = draftSchema.safeParse(JSON.parse(raw) as unknown);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function LocalCsvPreview({ productSlug }: { productSlug: string }) {
  const raw = useSyncExternalStore(subscribe, getDraftRaw, getServerDraftRaw);
  const draft = useMemo(() => parseDraft(raw), [raw]);

  if (!draft) {
    return (
      <p className="px-4 py-10 text-muted">
        Design a race number, MTB board, or trophy plate first, then return here to
        merge a CSV. Nothing is stored until you save a job.
      </p>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-8">
      <h1 className="text-3xl text-ink">CSV merge preview</h1>
      <p className="text-sm text-muted">
        Parse, map, and validate rows against the local draft. This does not create a
        proof or print files.
      </p>
      <CsvPanel
        design={draft.design}
        productSlug={productSlug || draft.productSlug}
        signedIn={false}
        supabaseConfigured={false}
      />
    </div>
  );
}
