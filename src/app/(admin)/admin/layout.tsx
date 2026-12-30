import type { ReactNode } from "react";
import { ConfigMissing } from "@/components/ui/config-missing";
import { SectionNav } from "@/components/ui/section-nav";
import { ShellHeader } from "@/components/ui/shell-header";
import { requireAdmin } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";

export const dynamic = "force-dynamic";

const ADMIN_NAV = [
  { href: "/admin", label: "Queue" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/archive", label: "Archive" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/templates", label: "Templates" },
  { href: "/admin/gallery", label: "Gallery" },
];

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  if (!getSupabasePublicConfig()) {
    return (
      <>
        <ShellHeader />
        <ConfigMissing area="admin console" />
      </>
    );
  }

  await requireAdmin();

  return (
    <>
      <ShellHeader />
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 pb-24 pt-12">
        <div>
          <h1 className="text-5xl text-ink">Admin console</h1>
        </div>
        <SectionNav items={ADMIN_NAV} />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </>
  );
}
