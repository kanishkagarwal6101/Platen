import { isMissingSchemaError } from "@/server/catalogue/schema-missing";
import { PipelineError } from "@/server/pipeline/errors";

export const GRANT_DENIED_MESSAGE =
  "The service role cannot read this table (Postgres 42501). Grant table privileges to service_role, then reload. This is not an empty result.";

export function isGrantDeniedError(error: {
  code?: string;
  message?: string;
} | null): boolean {
  if (!error) {
    return false;
  }
  if (error.code === "42501") {
    return true;
  }
  const message = error.message ?? "";
  return message.toLowerCase().includes("permission denied");
}

export function throwIfDbUnavailable(error: {
  code?: string;
  message?: string;
} | null): void {
  if (isMissingSchemaError(error)) {
    throw new PipelineError(
      503,
      "SCHEMA_MISSING",
      "Apply supabase/migrations before using the dashboards. Remote DDL is not run from this app.",
    );
  }
  if (isGrantDeniedError(error)) {
    throw new PipelineError(503, "GRANT_DENIED", GRANT_DENIED_MESSAGE);
  }
}

export function dbUnavailableMessage(error: {
  code?: string;
  message?: string;
} | null): string | null {
  if (isMissingSchemaError(error)) {
    return "Apply supabase/migrations and seed.sql, then reload.";
  }
  if (isGrantDeniedError(error)) {
    return GRANT_DENIED_MESSAGE;
  }
  return null;
}
