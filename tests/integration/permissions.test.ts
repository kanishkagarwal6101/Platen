/**
 * Live permission tests against a Supabase project.
 *
 * These skip unless NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
 * and SUPABASE_SECRET_KEY are set. They create two customers and one admin,
 * then assert RLS: customer B cannot read customer A's order, proof, invoice,
 * or storage path, and a customer cannot read production files or admin jobs.
 *
 * Run:
 *   npx vitest run tests/integration/permissions.test.ts
 *
 * See docs/PHASE1.md.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
const secret = process.env.SUPABASE_SECRET_KEY?.trim();
const live = Boolean(url && publishable && secret);

type Actor = {
  id: string;
  email: string;
  password: string;
  client: SupabaseClient;
  accountId: string;
};

function adminClient(): SupabaseClient {
  return createClient(url!, secret!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function anonClient(): SupabaseClient {
  return createClient(url!, publishable!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function createActor(
  service: SupabaseClient,
  label: string,
  role: "customer" | "admin",
): Promise<Actor> {
  const email = `phase1-${label}-${crypto.randomUUID()}@example.com`;
  const password = `Phase1-${crypto.randomUUID()}`;
  const { data, error } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: label },
  });
  if (error || !data.user) {
    throw new Error(`Could not create ${label}: ${error?.message ?? "no user"}`);
  }

  if (role === "admin") {
    const { error: roleError } = await service
      .from("profiles")
      .update({ role: "admin" })
      .eq("id", data.user.id);
    if (roleError) {
      throw new Error(roleError.message);
    }
  }

  const client = anonClient();
  const signed = await client.auth.signInWithPassword({ email, password });
  if (signed.error) {
    throw new Error(signed.error.message);
  }

  const { data: membership, error: memberError } = await service
    .from("account_members")
    .select("account_id")
    .eq("user_id", data.user.id)
    .single();
  if (memberError || !membership) {
    throw new Error("Signup trigger did not create a personal account.");
  }

  return {
    id: data.user.id,
    email,
    password,
    client,
    accountId: membership.account_id as string,
  };
}

describe.skipIf(!live)("Supabase permission tests", () => {
  const service = live ? adminClient() : null;
  let customerA: Actor;
  let customerB: Actor;
  let admin: Actor;
  let orderId = "";
  let proofId = "";
  let invoiceId = "";
  let designId = "";
  let productId = "";
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    if (!service) {
      return;
    }
    customerA = await createActor(service, "customer-a", "customer");
    customerB = await createActor(service, "customer-b", "customer");
    admin = await createActor(service, "admin", "admin");
    createdUserIds.push(customerA.id, customerB.id, admin.id);

    const { data: product, error: productError } = await service
      .from("products")
      .select("id")
      .eq("slug", "labels-stickers")
      .single();
    if (productError || !product) {
      throw new Error("Seed the catalogue before running permission tests.");
    }
    productId = product.id as string;

    const { data: order, error: orderError } = await service
      .from("orders")
      .insert({
        account_id: customerA.accountId,
        placed_by: customerA.id,
        status: "paid",
        currency: "GBP",
        net_minor: 508,
        vat_minor: 102,
        delivery_minor: 0,
        gross_minor: 610,
      })
      .select("id")
      .single();
    if (orderError || !order) {
      throw new Error(orderError?.message ?? "order insert failed");
    }
    orderId = order.id as string;

    const { data: job, error: jobError } = await service
      .from("jobs")
      .insert({
        order_id: orderId,
        job_no: 1,
        product_id: productId,
        config: {},
        quantity: 1,
        price_snapshot: {},
        net_minor: 508,
        vat_minor: 102,
        gross_minor: 610,
        artwork_source: "designer",
        stage: "proof",
      })
      .select("id")
      .single();
    if (jobError || !job) {
      throw new Error(jobError?.message ?? "job insert failed");
    }

    const { data: proof, error: proofError } = await service
      .from("proofs")
      .insert({
        job_id: job.id,
        version: 1,
        snapshot: { schema: 1 },
        snapshot_hash: "abc",
        status: "pending",
        created_by: customerA.id,
      })
      .select("id")
      .single();
    if (proofError || !proof) {
      throw new Error(proofError?.message ?? "proof insert failed");
    }
    proofId = proof.id as string;

    const { data: invoice, error: invoiceError } = await service
      .from("invoices")
      .insert({
        order_id: orderId,
        data: { test: true },
        pdf_path: `${customerA.accountId}/invoice.pdf`,
      })
      .select("id")
      .single();
    if (invoiceError || !invoice) {
      throw new Error(invoiceError?.message ?? "invoice insert failed");
    }
    invoiceId = invoice.id as string;

    const { data: design, error: designError } = await service
      .from("saved_designs")
      .insert({
        account_id: customerA.accountId,
        product_id: productId,
        name: "Customer A design",
        config: { widthMm: 50, heightMm: 50 },
        design: { schema: 1 },
      })
      .select("id")
      .single();
    if (designError || !design) {
      throw new Error(designError?.message ?? "saved design insert failed");
    }
    designId = design.id as string;

    await service.storage
      .from("artwork")
      .upload(`${customerA.accountId}/secret.txt`, "customer-a", {
        contentType: "text/plain",
        upsert: true,
      });
    await service.storage
      .from("production")
      .upload("DH26-TEST/file.pdf", "print", {
        contentType: "application/pdf",
        upsert: true,
      });
  }, 60_000);

  afterAll(async () => {
    if (!service) {
      return;
    }
    if (designId) {
      await service.from("saved_designs").delete().eq("id", designId);
    }
    if (orderId) {
      await service.from("invoices").delete().eq("order_id", orderId);
      await service.from("jobs").delete().eq("order_id", orderId);
      await service.from("orders").delete().eq("id", orderId);
    }
    for (const id of createdUserIds) {
      await service.auth.admin.deleteUser(id);
    }
  });

  it("lets customer A read their own order, proof, and invoice", async () => {
    const order = await customerA.client.from("orders").select("id").eq("id", orderId);
    expect(order.data).toHaveLength(1);
    const proof = await customerA.client.from("proofs").select("id").eq("id", proofId);
    expect(proof.data).toHaveLength(1);
    const invoice = await customerA.client
      .from("invoices")
      .select("id")
      .eq("id", invoiceId);
    expect(invoice.data).toHaveLength(1);
  });

  it("returns nothing when customer B requests customer A's records", async () => {
    const order = await customerB.client.from("orders").select("id").eq("id", orderId);
    expect(order.data ?? []).toHaveLength(0);
    const proof = await customerB.client.from("proofs").select("id").eq("id", proofId);
    expect(proof.data ?? []).toHaveLength(0);
    const invoice = await customerB.client
      .from("invoices")
      .select("id")
      .eq("id", invoiceId);
    expect(invoice.data ?? []).toHaveLength(0);
    const design = await customerB.client
      .from("saved_designs")
      .select("id")
      .eq("id", designId);
    expect(design.data ?? []).toHaveLength(0);

    const artwork = await customerB.client.storage
      .from("artwork")
      .download(`${customerA.accountId}/secret.txt`);
    expect(artwork.data).toBeNull();
  });

  it("hides production files, print_runs, settings, and webhook_events from customers", async () => {
    const production = await customerA.client.storage
      .from("production")
      .download("DH26-TEST/file.pdf");
    expect(production.data).toBeNull();

    const runs = await customerA.client.from("print_runs").select("id");
    expect(runs.data ?? []).toHaveLength(0);
    expect(runs.error).toBeTruthy();

    const settings = await customerA.client.from("settings").select("key");
    expect(settings.data ?? []).toHaveLength(0);

    const hooks = await customerA.client.from("webhook_events").select("event_id");
    expect(hooks.data ?? []).toHaveLength(0);
  });

  it("lets an admin read customer A's order and production objects", async () => {
    const order = await admin.client.from("orders").select("id").eq("id", orderId);
    expect(order.data).toHaveLength(1);
    const production = await admin.client.storage
      .from("production")
      .download("DH26-TEST/file.pdf");
    expect(production.error).toBeNull();
    expect(production.data).toBeTruthy();
  });

  it("stops a customer writing profiles.role", async () => {
    const { error } = await customerA.client
      .from("profiles")
      .update({ role: "admin" })
      .eq("id", customerA.id);
    expect(error).toBeTruthy();
    const { data } = await service!
      .from("profiles")
      .select("role")
      .eq("id", customerA.id)
      .single();
    expect(data?.role).toBe("customer");
  });
});
