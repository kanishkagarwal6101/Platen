export function EmptyState({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <section className="border border-ink/15 bg-surface p-6">
      <h2 className="text-xl text-ink">{title}</h2>
      <p className="mt-2 text-muted">{body}</p>
    </section>
  );
}
