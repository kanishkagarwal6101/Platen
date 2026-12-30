import type { ReactNode } from "react";
import { SiteFooter } from "@/components/ui/site-footer";
import { ShellHeader } from "@/components/ui/shell-header";

// Session links and missing-env auth screens must read runtime cookies and keys.
export const dynamic = "force-dynamic";

export default function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      <ShellHeader />
      <div className="flex flex-1 flex-col">{children}</div>
      <SiteFooter />
    </>
  );
}
