import { describe, expect, it } from "vitest";
import {
  GENERIC_LOGIN_ERROR,
  loginSchema,
  PASSWORD_MIN_LENGTH,
  signupSchema,
} from "@/lib/auth-schemas";
import { isAdminPath, isProtectedPath } from "@/lib/protected-paths";
import { missingRecordResponse } from "@/server/http/record-access";

describe("auth schemas", () => {
  it("requires passwords of at least 10 characters on signup", () => {
    expect(PASSWORD_MIN_LENGTH).toBe(10);
    const short = signupSchema.safeParse({
      fullName: "Ada",
      email: "ada@example.com",
      password: "short",
    });
    expect(short.success).toBe(false);

    const ok = signupSchema.safeParse({
      fullName: "Ada",
      email: "ada@example.com",
      password: "longenough",
    });
    expect(ok.success).toBe(true);
  });

  it("does not encode whether an email exists in the login error", () => {
    expect(GENERIC_LOGIN_ERROR.toLowerCase()).not.toContain("no account");
    expect(GENERIC_LOGIN_ERROR.toLowerCase()).not.toContain("not found");
    expect(loginSchema.safeParse({ email: "bad", password: "x" }).success).toBe(
      false,
    );
  });
});

describe("protected paths", () => {
  it("treats account, admin, checkout and signed-in designer routes as protected", () => {
    expect(isProtectedPath("/account")).toBe(true);
    expect(isProtectedPath("/account/orders")).toBe(true);
    expect(isProtectedPath("/admin/users")).toBe(true);
    expect(isProtectedPath("/checkout")).toBe(true);
    expect(isProtectedPath("/design/abc")).toBe(true);
    expect(isProtectedPath("/design/draft")).toBe(false);
    expect(isProtectedPath("/proofs/preview")).toBe(false);
    expect(isProtectedPath("/proofs/11111111-1111-4111-8111-000000000001")).toBe(true);
    expect(isProtectedPath("/login")).toBe(false);
    expect(isProtectedPath("/phase0")).toBe(false);
    expect(isAdminPath("/admin/jobs")).toBe(true);
  });
});

describe("cross-customer access", () => {
  it("maps a missing foreign record to 404, not 403", () => {
    const missing = missingRecordResponse();
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("NOT_FOUND");
  });
});
