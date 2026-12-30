import { isMissingSchemaError } from "@/server/catalogue/schema-missing";
import { PipelineError } from "@/server/pipeline/errors";

export function throwIfSchemaMissing(error: {
  code?: string;
  message?: string;
} | null): void {
  if (isMissingSchemaError(error)) {
    throw new PipelineError(
      503,
      "SCHEMA_MISSING",
      "Apply supabase/migrations before saving CSV rows, proofs, or print runs. Remote DDL is not run from this app.",
    );
  }
}
