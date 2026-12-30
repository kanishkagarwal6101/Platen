export function ConfigMissing({ area }: { area: string }) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-3 px-4 py-10"
    >
      <p className="text-sm uppercase tracking-[0.16em] text-muted">Setup</p>
      <h1 className="text-3xl text-ink">Supabase is not configured</h1>
      <p className="text-muted">
        The {area} needs a Supabase project. Copy names from{" "}
        <code className="text-ink">.env.example</code> into{" "}
        <code className="text-ink">.env.local</code> and set{" "}
        <code className="text-ink">NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
        <code className="text-ink">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>,
        and <code className="text-ink">SUPABASE_SECRET_KEY</code>. Phase 0 print
        and preview routes still run without those keys.
      </p>
    </main>
  );
}
