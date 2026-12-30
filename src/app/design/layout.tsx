import type { ReactNode } from "react";
import Link from "next/link";

export default function DesignerLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col lg:h-dvh lg:min-h-[40rem] lg:overflow-hidden">
      <div className="px-5 pt-3">
        <Link href="/" className="font-heading text-lg text-ink">
          Platen
        </Link>
      </div>
      <main id="main" tabIndex={-1} className="flex min-h-0 flex-1 flex-col">
        {children}
      </main>
    </div>
  );
}
