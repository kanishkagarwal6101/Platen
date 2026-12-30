import Link from "next/link";
import { AuthForm } from "@/components/ui/auth-form";
import { ConfigMissing } from "@/components/ui/config-missing";
import { resetRequestAction, updatePasswordAction } from "@/server/auth/actions";
import { getOptionalUser } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  if (!getSupabasePublicConfig()) {
    return <ConfigMissing area="password reset page" />;
  }

  const user = await getOptionalUser();

  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-10"
    >
      <div>
        <h1 className="text-3xl text-ink">Reset password</h1>
        <p className="mt-2 text-muted">
          {user
            ? "Choose a new password of at least 10 characters."
            : "Enter your email. If an account exists, we send a reset link."}
        </p>
      </div>
      {user ? (
        <AuthForm
          action={updatePasswordAction}
          submitLabel="Save password"
          fields={[
            {
              name: "password",
              label: "New password",
              type: "password",
              autoComplete: "new-password",
            },
          ]}
        />
      ) : (
        <AuthForm
          action={resetRequestAction}
          submitLabel="Send reset link"
          fields={[
            {
              name: "email",
              label: "Email",
              type: "email",
              autoComplete: "email",
            },
          ]}
        />
      )}
      <p className="text-sm text-muted">
        <Link href="/login" className="text-ink underline">
          Back to sign in
        </Link>
      </p>
    </main>
  );
}
