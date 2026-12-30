export function EmptyState({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <section className="glass p-6 sm:p-8">
      <h2 className="text-2xl text-ink">{title}</h2>
      <p className="mt-2 text-muted">{body}</p>
    </section>
  );
}
