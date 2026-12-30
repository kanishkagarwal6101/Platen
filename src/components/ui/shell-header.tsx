import { SiteNav } from "@/components/ui/site-nav";
import { APP_NAME } from "@/lib/brand";
import { signOutAction } from "@/server/auth/actions";
import { getOptionalUser } from "@/server/auth/session";

export async function ShellHeader() {
  const user = await getOptionalUser();
  const items = [
    { href: "/calculator", label: "Prices" },
    { href: "/gallery", label: "Gallery" },
    ...(user
      ? [
          { href: "/cart", label: "Cart" },
          { href: "/account", label: "Account" },
        ]
      : []),
    ...(user?.profile.role === "admin" ? [{ href: "/admin", label: "Admin" }] : []),
  ];

  return (
    <SiteNav
      brand={APP_NAME}
      items={items}
      signedIn={Boolean(user)}
      signOut={signOutAction}
    />
  );
}
