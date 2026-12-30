import { describe, expect, it } from "vitest";
import { zipStore } from "@/server/print/zip-store";

describe("production ZIP", () => {
  it("writes a store-method archive with the production filenames", () => {
    const zip = zipStore([
      { name: "DH26-00042_RACE-NUMBERS_20261230_J1-PRINT.pdf", bytes: new Uint8Array([1, 2, 3]) },
      { name: "DH26-00042_RACE-NUMBERS_20261230_J1-ROW-0001-007.png", bytes: new Uint8Array([4, 5]) },
    ]);
    const text = new TextDecoder().decode(zip);
    expect(zip[0]).toBe(0x50);
    expect(zip[1]).toBe(0x4b);
    expect(text).toContain("J1-PRINT.pdf");
    expect(text).toContain("J1-ROW-0001-007.png");
  });
});
