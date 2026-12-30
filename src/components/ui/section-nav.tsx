"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function SectionNav({
  items,
}: {
  items: { href: string; label: string }[];
}) {
  const pathname = usePathname();
  // The first item is the section root, so it only matches exactly.
  const root = items[0]?.href;
  return (
    <nav
      aria-label="Section"
      className="glass scroll-quiet flex max-w-full gap-1 self-start overflow-x-auto p-1.5"
    >
      {items.map((item) => {
        const active =
          pathname === item.href ||
          (item.href !== root && pathname.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className="tab min-h-11"
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
