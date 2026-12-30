"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string };

export function SiteNav({
  brand,
  items,
  signedIn,
  signOut,
}: {
  brand: string;
  items: Item[];
  signedIn: boolean;
  signOut: () => Promise<void>;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  function current(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined;
  }

  const account = signedIn ? (
    <form action={signOut}>
      <button type="submit" className="tab">
        Sign out
      </button>
    </form>
  ) : (
    <>
      <Link href="/login" className="tab" onClick={() => setOpen(false)}>
        Sign in
      </Link>
      <Link href="/signup" className="btn btn-primary" onClick={() => setOpen(false)}>
        Create account
      </Link>
    </>
  );

  return (
    <div className="sticky top-3 z-40 mx-auto mt-3 w-full max-w-6xl px-4">
      <div className="glass glass-dark px-3 py-2">
        <div className="flex min-h-11 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 px-2 font-heading text-xl text-ink">
            <PlatenMark />
            {brand}
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={current(item.href)}
                className="tab"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="hidden items-center gap-1 md:flex">{account}</div>
          <button
            type="button"
            className="btn btn-glass md:hidden"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
        {open ? (
          <nav
            id="site-menu"
            aria-label="Primary"
            className="flex flex-col gap-1 border-t border-white/10 pb-2 pt-3 md:hidden"
          >
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={current(item.href)}
                className="tab min-h-11"
                onClick={() => setOpen(false)}
              >
                {item.label}
              </Link>
            ))}
            {account}
          </nav>
        ) : null}
      </div>
    </div>
  );
}

/** Three overprinted inks: what a platen press does. */
function PlatenMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
      <g style={{ mixBlendMode: "screen" }}>
        <circle cx="10.5" cy="10.5" r="8" fill="#19b5ff" />
        <circle cx="17.5" cy="10.5" r="8" fill="#ff3d94" fillOpacity="0.85" />
        <circle cx="14" cy="17" r="8" fill="#ffb52e" fillOpacity="0.8" />
      </g>
    </svg>
  );
}
