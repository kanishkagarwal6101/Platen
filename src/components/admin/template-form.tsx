"use client";

import { useState } from "react";

export function TemplateForm({
  products,
}: {
  products: { id: string; name: string }[];
}) {
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [name, setName] = useState("");
  const [groupName, setGroupName] = useState("Classic");
  const [designJson, setDesignJson] = useState(
    JSON.stringify(
      {
        schema: 1,
        trim: { w: 1, h: 1, shape: "rect" },
        background: { colour: null },
        elements: [],
      },
      null,
      2,
    ),
  );
  const [notice, setNotice] = useState<string | null>(null);

  async function create() {
    let design: unknown;
    try {
      design = JSON.parse(designJson) as unknown;
    } catch {
      setNotice("Design must be valid JSON.");
      return;
    }
    const response = await fetch("/api/v1/admin/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, name, groupName, design }),
    });
    if (!response.ok) {
      setNotice("Could not create the template. Check the design JSON.");
      return;
    }
    window.location.reload();
  }

  return (
    <form
      className="grid gap-3 border border-ink/15 bg-surface p-4"
      onSubmit={(event) => {
        event.preventDefault();
        void create();
      }}
    >
      <h2 className="text-xl">New template</h2>
      <p className="text-sm text-muted">
        Positions in template JSON are fractions of the safe area. Open the
        designer on a saved job to refine artwork, then paste the design here.
      </p>
      <label className="text-sm">
        Product
        <select
          className="mt-1 h-11 w-full border border-ink/20 px-2"
          value={productId}
          onChange={(event) => setProductId(event.target.value)}
        >
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        Name
        <input
          className="mt-1 h-11 w-full border border-ink/20 px-2"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className="text-sm">
        Group
        <input
          className="mt-1 h-11 w-full border border-ink/20 px-2"
          value={groupName}
          onChange={(event) => setGroupName(event.target.value)}
        />
      </label>
      <label className="text-sm">
        Design JSON
        <textarea
          className="mt-1 min-h-40 w-full border border-ink/20 p-2 font-mono text-xs"
          value={designJson}
          onChange={(event) => setDesignJson(event.target.value)}
        />
      </label>
      {notice ? <p className="text-sm text-danger">{notice}</p> : null}
      <button
        type="submit"
        className="inline-flex h-11 items-center justify-center rounded-[3px] bg-accent px-4 text-sm font-medium text-white"
      >
        Create template
      </button>
    </form>
  );
}
