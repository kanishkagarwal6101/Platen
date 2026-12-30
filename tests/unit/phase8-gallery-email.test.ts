import { describe, expect, it } from "vitest";
import {
  groupGalleryByFamily,
  makeLikeThisHref,
  parseGallerySpecs,
  SAMPLE_WORK_LABEL,
  sampleWorkCaption,
} from "@/core/gallery/gallery-item";
import { LOCAL_GALLERY_ITEMS } from "@/core/gallery/local-items";
import { renderNotifyEmail } from "@/server/email/templates";

describe("gallery sample work (D-13)", () => {
  it("labels every local item as sample work and groups by family", () => {
    expect(LOCAL_GALLERY_ITEMS).toHaveLength(6);
    for (const item of LOCAL_GALLERY_ITEMS) {
      expect(item.isSample).toBe(true);
      expect(sampleWorkCaption(item.isSample)).toBe(SAMPLE_WORK_LABEL);
      expect(item.title.toLowerCase()).toContain("sample work");
    }
    const families = groupGalleryByFamily(LOCAL_GALLERY_ITEMS);
    expect(families.map((family) => family.divisionSlug)).toEqual([
      "labels-stickers",
      "race-event-numbers",
      "mtb-boards",
      "stamps",
      "trophies",
      "laser-cut-work",
    ]);
  });

  it("opens the configurator with the sample size and material", () => {
    const race = LOCAL_GALLERY_ITEMS[1];
    expect(race).toBeDefined();
    if (!race) {
      return;
    }
    const href = makeLikeThisHref(race.specs);
    expect(href.startsWith("/products/race-event-numbers?")).toBe(true);
    expect(href).toContain("w=210");
    expect(href).toContain("h=148");
    expect(href).toContain("material=33333333-3333-4333-8333-000000000201");
  });

  it("rejects incomplete gallery specs", () => {
    expect(parseGallerySpecs({ sizeMm: "50 × 50", material: "White vinyl" })).toBeUndefined();
  });
});

describe("SPEC §12 email templates", () => {
  it("renders HTML and text with a sign-in link and no production file path", () => {
    const rendered = renderNotifyEmail({
      template: "order_paid",
      text: "Order DH26-00042 is paid. Invoice INV-1.",
      actionHref: "http://localhost:3000/orders/11111111-1111-4111-8111-000000000001",
      actionLabel: "View the order and invoice",
    });
    expect(rendered.subject).toContain("paid");
    expect(rendered.html).toContain("View the order and invoice");
    expect(rendered.html).toContain("/orders/");
    expect(rendered.html).not.toContain("production/");
    expect(rendered.html).not.toContain("PRINT.pdf");
    expect(rendered.text).toContain("sign in");
  });

  it("escapes HTML in the body", () => {
    const rendered = renderNotifyEmail({
      template: "changes_requested",
      text: `Please change <script>alert(1)</script>`,
    });
    expect(rendered.html).toContain("&lt;script&gt;");
    expect(rendered.html).not.toContain("<script>alert(1)</script>");
  });
});
