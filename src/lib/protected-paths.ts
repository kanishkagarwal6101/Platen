const PROTECTED_PREFIXES = [
  "/account",
  "/admin",
  "/checkout",
  "/orders",
  "/proofs",
  "/cart",
] as const;

/** Paths that need a session. proxy.ts uses this for convenience redirects only. */
export function isProtectedPath(pathname: string): boolean {
  // Local watermarked preview does not persist a proof or need a session (D-28).
  if (pathname === "/proofs/preview") {
    return false;
  }
  if (
    PROTECTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  ) {
    return true;
  }
  if (pathname.startsWith("/design/") && pathname !== "/design/draft") {
    return true;
  }
  return false;
}

export function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}
