"use client";

import { useState } from "react";
import { ReorderButton } from "@/components/dashboard/reorder-button";

export function DesignActions({
  designId,
  name,
}: {
  designId: string;
  name: string;
}) {
  const [value, setValue] = useState(name);
  const [notice, setNotice] = useState<string | null>(null);

  async function rename() {
    const response = await fetch(`/api/v1/designs/${designId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: value }),
    });
    if (!response.ok) {
      setNotice("Could not rename the design.");
      return;
    }
    window.location.reload();
  }

  async function remove() {
    const response = await fetch(`/api/v1/designs/${designId}`, { method: "DELETE" });
    if (!response.ok) {
      setNotice("Could not delete the design.");
      return;
    }
    window.location.reload();
  }

  return (
    <div className="mt-3 flex flex-col gap-2">
      <label className="text-sm">
        Name
        <input
          className="mt-1 field w-full"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void rename()}
          className="btn btn-glass"
        >
          Rename
        </button>
        <button
          type="button"
          onClick={() => void remove()}
          className="btn btn-glass"
        >
          Delete
        </button>
        <ReorderButton endpoint={`/api/v1/designs/${designId}/reorder`} label="Reuse" />
      </div>
      {notice ? <p className="text-sm text-danger">{notice}</p> : null}
    </div>
  );
}
