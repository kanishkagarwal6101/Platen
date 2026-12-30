import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { GrantError } from "@/components/dashboard/grant-error";
import { UserActions } from "@/components/admin/user-actions";
import { requireAdmin } from "@/server/auth/session";
import { searchUsers } from "@/server/dashboard/admin-users";
import { loadDashboard } from "@/server/dashboard/load-or-error";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireAdmin();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  const loaded = await loadDashboard(() => searchUsers(q));
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const users = loaded.data;
  return (
    <div className="flex flex-col gap-4">
      <form method="get" className="flex gap-2">
        <input
          className="field flex-1"
          name="q"
          defaultValue={q}
          placeholder="Search by name"
        />
        <button
          type="submit"
          className="btn btn-primary"
        >
          Search
        </button>
      </form>
      {users.length === 0 ? (
        <EmptyState title="No users" body="Signed-up accounts appear here." />
      ) : (
        <ul className="flex flex-col gap-3">
          {users.map((user) => (
            <li key={user.id} className="glass p-5 sm:p-6">
              <Link href={`/admin/users/${user.id}`} className="text-ink">
                {user.full_name || "Unnamed"} · {user.role} · {user.status}
              </Link>
              <p className="text-sm text-muted">{user.email ?? "No email"}</p>
              <div className="mt-3">
                <UserActions userId={user.id} role={user.role} status={user.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
