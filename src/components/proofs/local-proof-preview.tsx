"use client";

import { useMemo, useSyncExternalStore } from "react";
import { ProofReview } from "@/components/proofs/proof-review";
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

export function LocalProofPreview({ productSlug }: { productSlug: string }) {
  const raw = useSyncExternalStore(subscribe, getDraftRaw, getServerDraftRaw);
  const draft = useMemo(() => parseDraft(raw), [raw]);

  if (!draft) {
    return (
      <p className="px-4 py-10 text-muted">
        Design something first, then open the artwork preview from the designer.
      </p>
    );
  }

  const slug = draft.productSlug || productSlug;
  return (
    <ProofReview
      proofId={null}
      version={null}
      status={null}
      snapshotHash={null}
      previewUrl={null}
      widthMm={draft.job.widthMm}
      heightMm={draft.job.heightMm}
      mirrorNote={slug === "stamps"}
      localPreview
      productSlug={slug}
      designJson={JSON.stringify(draft.design)}
    />
  );
}
