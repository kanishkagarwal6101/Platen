import type { ReactNode } from "react";
import Link from "next/link";

export default function DesignerLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="border-b border-ink/15 bg-surface px-4 py-2 text-sm">
        <Link href="/" className="text-ink">
          Digital Heroes
        </Link>
      </div>
      <main id="main" tabIndex={-1} className="flex min-h-0 flex-1 flex-col">
        {children}
      </main>
    </div>
  );
}
