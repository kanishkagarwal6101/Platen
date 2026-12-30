import Link from "next/link";
import { APP_NAME } from "@/lib/brand";

export function SiteFooter() {
  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-white/10 px-4 py-8 text-sm text-muted">
      <p>{APP_NAME}. Every price includes VAT.</p>
      <nav aria-label="Footer" className="flex flex-wrap gap-1">
        <Link href="/#products" className="tab">
          Products
        </Link>
        <Link href="/calculator" className="tab">
          Prices
        </Link>
        <Link href="/gallery" className="tab">
          Gallery
        </Link>
      </nav>
    </footer>
  );
}
