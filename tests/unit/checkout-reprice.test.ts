import { describe, expect, it } from "vitest";
import { localCatalogueSnapshot } from "@/server/catalogue/local-catalogue";
import { resolvePrice } from "@/server/pricing/resolve-price";
import { checkoutSchema } from "@/server/checkout/start-checkout";

describe("server re-price at checkout", () => {
  const catalogue = localCatalogueSnapshot();
  const labels = catalogue.divisions[0]!.product;

  it("recomputes the charged total from catalogue rates", () => {
    const priced = resolvePrice(labels, catalogue.settings, {
      productSlug: labels.slug,
      widthMm: 50,
      heightMm: 50,
      quantity: 1,
      materialId: labels.materials[0]!.id,
      optionIds: [labels.options[0]!.id],
    });
    expect(priced.price.grossMinor).toBe(60960);
  });

  it("does not accept a client total on the checkout body", () => {
    const parsed = checkoutSchema.safeParse({
      billing: {
        name: "Ada",
        line1: "1 Road",
        city: "Manchester",
        postcode: "M1 1AA",
        country: "United Kingdom",
      },
      delivery: {
        name: "Ada",
        line1: "1 Road",
        city: "Manchester",
        postcode: "M1 1AA",
        country: "United Kingdom",
      },
      grossMinor: 1,
      amountMinor: 1,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect("grossMinor" in parsed.data).toBe(false);
      expect("amountMinor" in parsed.data).toBe(false);
    }
  });
});
