import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabasePublicConfig } from "@/server/env";
import { IntegrationNotConfiguredError } from "@/server/http/errors";

export function requireSupabasePublicConfig(): {
  url: string;
  publishableKey: string;
} {
  const config = getSupabasePublicConfig();
  if (!config) {
    throw new IntegrationNotConfiguredError(
      "SUPABASE_NOT_CONFIGURED",
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }
  return config;
}

/** Cookie-backed client. RLS applies as the signed-in user. */
export async function createUserSupabase() {
  const config = requireSupabasePublicConfig();
  const cookieStore = await cookies();

  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const cookie of cookiesToSet) {
            cookieStore.set(cookie.name, cookie.value, cookie.options);
          }
        } catch {
          // Server Components cannot write cookies; proxy.ts refreshes the session.
        }
      },
    },
  });
}
