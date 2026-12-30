import { apiError } from "@/server/http/errors";

/**
 * Cross-customer lookups return 404 so ids are not confirmed to exist
 * (SPEC §4). Callers must not use 403 for another account's record.
 */
export function missingRecordResponse() {
  return {
    status: 404 as const,
    body: apiError("NOT_FOUND", "Not found."),
  };
}

export function unauthenticatedResponse() {
  return {
    status: 401 as const,
    body: apiError("UNAUTHENTICATED", "Sign in to continue."),
  };
}

export function supabaseMissingResponse() {
  return {
    status: 503 as const,
    body: apiError(
      "SUPABASE_NOT_CONFIGURED",
      "Supabase is not configured. Set the Supabase URL, publishable key, and secret key.",
    ),
  };
}
