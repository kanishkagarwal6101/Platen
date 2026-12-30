import { NextResponse } from "next/server";
import { requireUserApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { accountIdForUser } from "@/server/jobs/account";
import { unlockCheckout } from "@/server/checkout/mark-order-paid";
import { createRazorpayProvider } from "@/server/payments/razorpay-provider";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const user = await requireUserApi();
    if (user.profile.role === "admin") {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const accountId = await accountIdForUser(user.id);
    if (!accountId) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const supabase = createServiceSupabase();
    const { data: order } = await supabase
      .from("orders")
      .select("id, checkout_provider_order_id")
      .eq("account_id", accountId)
      .eq("status", "draft")
      .maybeSingle();
    if (!order) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    if (order.checkout_provider_order_id) {
      const paid = await createRazorpayProvider().fetchOrderPaid(
        order.checkout_provider_order_id,
      );
      if (paid) {
        return jsonError(
          409,
          "CHECKOUT_LOCKED",
          "This payment already succeeded. Refresh the order page.",
        );
      }
    }
    await unlockCheckout(order.id);
    return NextResponse.json({ unlocked: true });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
