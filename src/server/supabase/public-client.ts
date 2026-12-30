import "server-only";

import { createClient } from "@supabase/supabase-js";
import { requireSupabasePublicConfig } from "@/server/supabase/user-client";

/**
 * Publishable-key client with no cookie session. Catalogue rows are public
 * (RLS allows anon select), so this read does not need a Next.js request store.
 */
export function createPublicSupabase() {
  const config = requireSupabasePublicConfig();
  return createClient(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
