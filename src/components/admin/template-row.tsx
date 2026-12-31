"use client";

import { useState } from "react";
import { apiMessage } from "@/lib/api-message";

export function TemplateRow({
  template,
}: {
  template: {
    id: string;
    name: string;
    groupName: string;
    productName: string;
    active: boolean;
    designJson: string;
  };
}) {
  const [name, setName] = useState(template.name);
  const [groupName, setGroupName] = useState(template.groupName);
  const [active, setActive] = useState(template.active);
  const [designJson, setDesignJson] = useState(template.designJson);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    let design: unknown;
    try {
      design = JSON.parse(designJson) as unknown;
    } catch {
      setNotice({ ok: false, text: "The design is not valid JSON." });
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/v1/admin/templates/${template.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, groupName, active, design }),
      });
      setNotice(
        response.ok
          ? { ok: true, text: "Saved. New designs use it; existing jobs do not change." }
          : { ok: false, text: await apiMessage(response, "Could not save the template.") },
      );
    } catch {
      setNotice({ ok: false, text: "Could not save. Check your connection." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="glass">
      <details className="p-5 sm:p-6">
        <summary className="cursor-pointer text-ink">
          {template.name}
          <span className="text-sm text-muted">
            {" "}
            · {template.productName} · {template.groupName} ·{" "}
            {template.active ? "offered" : "hidden"}
          </span>
        </summary>
        <form
          className="mt-4 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-muted">
              Name
              <input
                required
                maxLength={120}
                className="field mt-1 w-full"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className="text-sm text-muted">
              Group
              <input
                required
                maxLength={80}
                className="field mt-1 w-full"
                value={groupName}
                onChange={(event) => setGroupName(event.target.value)}
              />
            </label>
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={active}
              onChange={(event) => setActive(event.target.checked)}
            />
            Offer this template to customers
          </label>
          <label className="text-sm text-muted">
            Design JSON. Positions and sizes are fractions of the safe area, from 0 to 1.
            <textarea
              className="field mt-1 min-h-48 w-full font-mono text-xs"
              value={designJson}
              onChange={(event) => setDesignJson(event.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-primary justify-self-start" disabled={busy}>
            {busy ? "Saving…" : "Save template"}
          </button>
          {notice ? (
            <p role="status" className={`text-sm ${notice.ok ? "text-ok" : "text-danger"}`}>
              {notice.text}
            </p>
          ) : null}
        </form>
      </details>
    </li>
  );
}
