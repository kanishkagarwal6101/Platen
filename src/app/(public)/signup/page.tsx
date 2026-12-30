import Link from "next/link";
import { AuthForm } from "@/components/ui/auth-form";
import { ConfigMissing } from "@/components/ui/config-missing";
import { signupAction } from "@/server/auth/actions";
import { getSupabasePublicConfig } from "@/server/env";

export const dynamic = "force-dynamic";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  if (!getSupabasePublicConfig()) {
    return <ConfigMissing area="signup page" />;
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
      className="glass mx-auto my-12 flex w-[calc(100%-2rem)] max-w-md flex-col gap-6 p-6 sm:my-20 sm:p-9"
    >
      <div>
        <h1 className="text-4xl text-ink">Create account</h1>
        <p className="mt-2 text-muted">
          Saving, uploading, and paying need an account. Passwords must be at
          least 10 characters.
        </p>
      </div>
      <AuthForm
        action={signupAction}
        submitLabel="Create account"
        nextPath={nextPath}
        fields={[
          {
            name: "fullName",
            label: "Name",
            type: "text",
            autoComplete: "name",
          },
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
            autoComplete: "new-password",
          },
        ]}
      />
      <p className="text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </main>
  );
}
