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
