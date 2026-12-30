import Link from "next/link";
import { getOptionalUser } from "@/server/auth/session";
import { signOutAction } from "@/server/auth/actions";

export async function ShellHeader() {
  const user = await getOptionalUser();

  return (
    <header className="border-b border-ink/15 bg-surface">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="font-heading text-lg tracking-tight text-ink">
          Digital Heroes
        </Link>
        <nav
          aria-label="Primary"
          className="flex flex-wrap items-center gap-4 text-sm text-muted"
        >
          <Link href="/calculator" className="hover:text-ink">
            Calculator
          </Link>
          <Link href="/gallery" className="hover:text-ink">
            Gallery
          </Link>
          <Link href="/phase0" className="hover:text-ink">
            Phase 0
          </Link>
          {user ? (
            <>
              <Link href="/cart" className="hover:text-ink">
                Cart
              </Link>
              <Link href="/account" className="hover:text-ink">
                Account
              </Link>
              {user.profile.role === "admin" ? (
                <Link href="/admin" className="hover:text-ink">
                  Admin
                </Link>
              ) : null}
              <form action={signOutAction}>
                <button type="submit" className="hover:text-ink">
                  Sign out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="hover:text-ink">
                Sign in
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-9 items-center rounded-[3px] bg-accent px-3 text-sm font-medium text-white"
              >
                Create account
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
