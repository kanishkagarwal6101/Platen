import { describe, expect, it } from "vitest";
import { isReservedAddress } from "@/core/email/reserved-address";

describe("reserved test addresses", () => {
  it("blocks addresses that can never receive mail", () => {
    for (const email of [
      "phase7-dashboard@example.com",
      "Ada@Example.COM",
      "a@mail.example.org",
      "customer@example.test",
      "a@localhost",
    ]) {
      expect(isReservedAddress(email)).toBe(true);
    }
  });

  it("allows real addresses, including lookalikes", () => {
    for (const email of ["ada@gmail.com", "a@myexample.com", "a@example.co.uk", "a@test.com"]) {
      expect(isReservedAddress(email)).toBe(false);
    }
  });
});
