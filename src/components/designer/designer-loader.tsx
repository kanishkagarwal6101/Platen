"use client";

import dynamic from "next/dynamic";
import type { DesignerAppProps } from "./designer-app";

const DesignerApp = dynamic(
  () => import("./designer-app").then((mod) => mod.DesignerApp),
  {
    ssr: false,
    loading: () => (
      <p className="px-4 py-10 text-muted">Loading the designer…</p>
    ),
  },
);

/** Konva stays on designer routes. Public catalogue pages never import this. */
export function DesignerLoader(props: DesignerAppProps) {
  return <DesignerApp {...props} />;
}
