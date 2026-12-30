import { getCronSecret, getInternalSecret } from "@/server/env";

function headerOrQuery(
  request: Request,
  headerName: string,
  queryName: string,
): string | undefined {
  const header = request.headers.get(headerName)?.trim();
  if (header) {
    return header;
  }
  const url = new URL(request.url);
  return url.searchParams.get(queryName)?.trim() || undefined;
}

/**
 * Local Phase 0 proofs run without INTERNAL_SECRET.
 * Once the secret is set, internal routes require it.
 */
export function isInternalRequestAllowed(request: Request): boolean {
  const secret = getInternalSecret();
  if (!secret) {
    return true;
  }
  return headerOrQuery(request, "x-internal-secret", "secret") === secret;
}

export function isCronRequestAllowed(request: Request): boolean {
  const secret = getCronSecret();
  if (!secret) {
    return process.env.NODE_ENV !== "production";
  }
  const auth = request.headers.get("authorization");
  return auth === `Bearer ${secret}`;
}
