import Link from "next/link";
import { AuthForm } from "@/components/ui/auth-form";
import { ConfigMissing } from "@/components/ui/config-missing";
import { loginAction } from "@/server/auth/actions";
import { getSupabasePublicConfig } from "@/server/env";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  if (!getSupabasePublicConfig()) {
    return <ConfigMissing area="sign-in page" />;
  }

  const params = await searchParams;
  const nextPath =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/account";

  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-10"
    >
      <div>
        <h1 className="text-3xl text-ink">Sign in</h1>
        <p className="mt-2 text-muted">
          Use the email and password for your Digital Heroes account.
        </p>
      </div>
      <AuthForm
        action={loginAction}
        submitLabel="Sign in"
        nextPath={nextPath}
        fields={[
          {
            name: "email",
            label: "Email",
            type: "email",
            autoComplete: "email",
          },
          {
            name: "password",
            label: "Password",
            type: "password",
            autoComplete: "current-password",
          },
        ]}
      />
      <p className="text-sm text-muted">
        <Link href="/reset-password" className="text-ink underline">
          Reset password
        </Link>
        {" · "}
        <Link href="/signup" className="text-ink underline">
          Create account
        </Link>
      </p>
    </main>
  );
}
