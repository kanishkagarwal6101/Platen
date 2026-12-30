import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { GrantError } from "@/components/dashboard/grant-error";
import { requireAdmin } from "@/server/auth/session";
import { listAdminProducts } from "@/server/dashboard/admin-catalogue";
import { loadDashboard } from "@/server/dashboard/load-or-error";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AdminProductsPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireAdmin();
  const loaded = await loadDashboard(() => listAdminProducts());
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const products = loaded.data;
  if (products.length === 0) {
    return (
      <EmptyState
        title="No products"
        body="Seed the catalogue, then edit config, materials, options and tiers here."
      />
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {products.map((product) => (
        <li key={product.id} className="border border-ink/15 bg-surface p-4">
          <Link href={`/admin/products/${product.id}`} className="text-ink">
            {product.name} · {product.divisionName} · v{product.config_version} ·{" "}
            {product.active ? "active" : "inactive"}
          </Link>
        </li>
      ))}
    </ul>
  );
}
