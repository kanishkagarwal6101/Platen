import { GrantError } from "@/components/dashboard/grant-error";
import { ProfileForm } from "@/components/dashboard/profile-form";
import { requireUser } from "@/server/auth/session";
import { loadCustomerProfile } from "@/server/dashboard/customer-data";
import { loadDashboard } from "@/server/dashboard/load-or-error";
import { getSupabasePublicConfig } from "@/server/env";

function readAddress(value: unknown) {
  const record =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    line1: typeof record.line1 === "string" ? record.line1 : "",
    line2: typeof record.line2 === "string" ? record.line2 : "",
    city: typeof record.city === "string" ? record.city : "",
    postcode: typeof record.postcode === "string" ? record.postcode : "",
    country: typeof record.country === "string" ? record.country : "",
  };
}

export default async function AccountSettingsPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  const user = await requireUser();
  const loaded = await loadDashboard(() => loadCustomerProfile(user.id));
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const profile = loaded.data;
  return (
    <ProfileForm
      fullName={profile.profile?.full_name ?? user.profile.full_name}
      phone={profile.profile?.phone ?? ""}
      email={user.email ?? ""}
      status={user.profile.status}
      memberSince={user.profile.created_at}
      billing={readAddress(profile.account?.billing_address)}
      vatNumber={profile.account?.vat_number ?? ""}
    />
  );
}
