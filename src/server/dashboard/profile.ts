import "server-only";

import { z } from "zod";
import { throwIfDbUnavailable } from "@/server/http/db-error";
import { PipelineError } from "@/server/pipeline/errors";
import { createUserSupabase } from "@/server/supabase/user-client";

export const addressSchema = z.object({
  line1: z.string().trim().max(120).optional().default(""),
  line2: z.string().trim().max(120).optional().default(""),
  city: z.string().trim().max(80).optional().default(""),
  postcode: z.string().trim().max(20).optional().default(""),
  country: z.string().trim().max(80).optional().default(""),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40).optional().nullable(),
  billingAddress: addressSchema.optional(),
  vatNumber: z.string().trim().max(40).optional().nullable(),
});

export async function updateOwnProfile(args: {
  userId: string;
  accountId: string;
  input: z.infer<typeof profileUpdateSchema>;
}): Promise<void> {
  const supabase = await createUserSupabase();
  const profile = await supabase
    .from("profiles")
    .update({
      full_name: args.input.fullName,
      phone: args.input.phone || null,
    })
    .eq("id", args.userId);
  throwIfDbUnavailable(profile.error);
  if (profile.error) {
    throw new PipelineError(500, "SAVE_FAILED", "Could not save the profile.");
  }

  const account = await supabase
    .from("accounts")
    .update({
      billing_address: args.input.billingAddress ?? null,
      vat_number: args.input.vatNumber || null,
    })
    .eq("id", args.accountId);
  throwIfDbUnavailable(account.error);
  if (account.error) {
    throw new PipelineError(500, "SAVE_FAILED", "Could not save the billing address.");
  }
}
