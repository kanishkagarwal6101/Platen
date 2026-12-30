import { describe, expect, it } from "vitest";
import { isMissingSchemaError } from "@/server/catalogue/schema-missing";

describe("catalogue schema fallback", () => {
  it("treats a missing divisions table as schema-not-applied", () => {
    expect(
      isMissingSchemaError({
        code: "PGRST205",
        message: "Could not find the table 'public.divisions' in the schema cache",
      }),
    ).toBe(true);
  });

  it("does not hide a permission or query error", () => {
    expect(
      isMissingSchemaError({
        code: "42501",
        message: "permission denied for table divisions",
      }),
    ).toBe(false);
    expect(isMissingSchemaError(null)).toBe(false);
  });
});
