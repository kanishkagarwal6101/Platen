export function GrantError({ message }: { message: string }) {
  return (
    <section className="border border-danger bg-surface p-6">
      <h2 className="text-xl text-ink">Database access failed</h2>
      <p className="mt-2 text-sm text-danger">{message}</p>
    </section>
  );
}
