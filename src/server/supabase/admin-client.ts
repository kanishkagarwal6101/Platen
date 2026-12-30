import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig, getSupabaseSecretKey } from "@/server/env";
import { IntegrationNotConfiguredError } from "@/server/http/errors";

/**
 * Service-role client. Bypasses RLS. Use only after requireAdmin() or for
 * trusted server jobs (signup is handled by the database trigger).
 */
export function createServiceSupabase() {
  const config = getSupabasePublicConfig();
  const secret = getSupabaseSecretKey();
  if (!config || !secret) {
    throw new IntegrationNotConfiguredError(
      "SUPABASE_NOT_CONFIGURED",
      "Supabase service role is not configured. Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY.",
    );
  }

  return createClient(config.url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
