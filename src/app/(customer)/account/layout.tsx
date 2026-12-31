import type { ReactNode } from "react";
import { ConfigMissing } from "@/components/ui/config-missing";
import { SectionNav } from "@/components/ui/section-nav";
import { ShellHeader } from "@/components/ui/shell-header";
import { requireUser } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";

export const dynamic = "force-dynamic";

const ACCOUNT_NAV = [
  { href: "/account", label: "Dashboard" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/designs", label: "Saved designs" },
  { href: "/account/proofs", label: "Proofs" },
  { href: "/account/invoices", label: "Invoices" },
  { href: "/account/settings", label: "Settings" },
];

export default async function AccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  if (!getSupabasePublicConfig()) {
    return (
      <>
        <ShellHeader />
        <ConfigMissing area="customer account" />
      </>
    );
  }

  const user = await requireUser();

  return (
    <>
      <ShellHeader />
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 pb-24 pt-12">
        <div>
          <h1 className="text-5xl text-ink">
            {user.profile.full_name || "Your account"}
          </h1>
        </div>
        <SectionNav items={ACCOUNT_NAV} />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </>
  );
}
