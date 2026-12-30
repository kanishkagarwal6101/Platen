import { NextResponse } from "next/server";
import { AuthRequiredError } from "@/server/auth/session";
import { apiError } from "@/server/http/errors";
import { supabaseMissingResponse } from "@/server/http/record-access";
import { IntegrationNotConfiguredError } from "@/server/http/errors";

export function jsonError(status: number, code: string, message: string) {
  return NextResponse.json(apiError(code, message), { status });
}

export function handleAuthRouteError(error: unknown) {
  if (error instanceof AuthRequiredError) {
    return jsonError(error.status, error.code, error.message);
  }
  if (error instanceof IntegrationNotConfiguredError) {
    const missing = supabaseMissingResponse();
    return NextResponse.json(missing.body, { status: missing.status });
  }
  throw error;
}
