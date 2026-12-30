import Link from "next/link";

export function SectionNav({
  items,
}: {
  items: { href: string; label: string }[];
}) {
  return (
    <nav className="flex flex-wrap gap-2 border-b border-ink/15 pb-3 text-sm">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="rounded-[3px] border border-ink/15 bg-surface px-3 py-2 text-ink hover:border-ink/40"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
