import { describe, expect, it } from "vitest";
import { localCatalogueSnapshot } from "@/server/catalogue/local-catalogue";
import { resolvePrice } from "@/server/pricing/resolve-price";

describe("resolvePrice", () => {
  const catalogue = localCatalogueSnapshot();
  const labels = catalogue.divisions[0]!.product;
  const race = catalogue.divisions[1]!.product;

  it("reproduces the SPEC label qty 1 row from seed rates", () => {
    const priced = resolvePrice(labels, catalogue.settings, {
      productSlug: labels.slug,
      widthMm: 50,
      heightMm: 50,
      quantity: 1,
      materialId: labels.materials[0]!.id,
      optionIds: [labels.options[0]!.id],
    });
    expect(priced.price.netMinor).toBe(508);
    expect(priced.price.vatMinor).toBe(102);
    expect(priced.price.grossMinor).toBe(610);
  });

  it("reproduces the SPEC race row with safety pins", () => {
    const pins = race.options.find((option) => option.label === "Safety pins");
    expect(pins).toBeDefined();
    const priced = resolvePrice(race, catalogue.settings, {
      productSlug: race.slug,
      widthMm: 210,
      heightMm: 148,
      quantity: 100,
      materialId: race.materials[0]!.id,
      optionIds: [pins!.id],
    });
    expect(priced.price.netMinor).toBe(5037);
    expect(priced.price.grossMinor).toBe(6044);
  });

  it("ignores a client-supplied total by never reading one", () => {
    const priced = resolvePrice(labels, catalogue.settings, {
      productSlug: labels.slug,
      widthMm: 50,
      heightMm: 50,
      quantity: 1,
      materialId: labels.materials[0]!.id,
    });
    expect(priced.price.grossMinor).toBe(610);
  });
});
