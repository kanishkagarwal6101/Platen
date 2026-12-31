import { notFound } from "next/navigation";
import { z } from "zod";
import { GrantError } from "@/components/dashboard/grant-error";
import { ProductEditor } from "@/components/admin/product-editor";
import { requireAdmin } from "@/server/auth/session";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";
import { loadAdminProduct } from "@/server/dashboard/admin-catalogue";
import { loadDashboard } from "@/server/dashboard/load-or-error";

const idSchema = z.string().uuid();

export default async function AdminProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) {
    notFound();
  }
  const loaded = await loadDashboard(() => loadAdminProduct(parsed.data));
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const detail = loaded.data;
  if (!detail) {
    notFound();
  }
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl text-ink">{detail.product.name}</h2>
      <ProductEditor
        productId={detail.product.id}
        name={detail.product.name}
        active={detail.product.active}
        configJson={JSON.stringify(detail.product.config, null, 2)}
        currency={(await loadCatalogue()).settings.currency}
        materials={detail.materials}
        options={detail.options}
        tiers={detail.tiers}
      />
    </div>
  );
}
