import "server-only";

import { createUserSupabase } from "@/server/supabase/user-client";

export async function accountIdForUser(userId: string): Promise<string | null> {
  const supabase = await createUserSupabase();
  const { data, error } = await supabase
    .from("account_members")
    .select("account_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();
  if (error || !data) {
    return null;
  }
  return data.account_id;
}
