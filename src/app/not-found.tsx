import Link from "next/link";

export default function NotFound() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-3 px-4 py-16"
    >
      <h1 className="text-4xl text-ink">Page not found</h1>
      <p className="text-muted">
        That address is not available. If you followed a link to an order or
        preview, it may belong to another account.
      </p>
      <Link href="/" className="text-ink underline">
        Back to the home page
      </Link>
    </main>
  );
}
