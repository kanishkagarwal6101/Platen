import { EmptyState } from "@/components/ui/empty-state";
import { GrantError } from "@/components/dashboard/grant-error";
import { TemplateForm } from "@/components/admin/template-form";
import { requireAdmin } from "@/server/auth/session";
import { listAdminProducts, listAdminTemplates } from "@/server/dashboard/admin-catalogue";
import { loadDashboard } from "@/server/dashboard/load-or-error";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AdminTemplatesPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireAdmin();
  const loaded = await loadDashboard(async () => ({
    templates: await listAdminTemplates(),
    products: await listAdminProducts(),
  }));
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const { templates, products } = loaded.data;
  return (
    <div className="flex flex-col gap-4">
      <TemplateForm
        products={products.map((product) => ({ id: product.id, name: product.name }))}
      />
      {templates.length === 0 ? (
        <EmptyState
          title="No templates"
          body="Three templates per product are seeded. Create more here."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {templates.map((template) => (
            <li key={template.id} className="border border-ink/15 bg-surface p-4">
              <p className="text-ink">
                {template.name} · {template.productName} · {template.group_name} ·{" "}
                {template.active ? "active" : "inactive"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
