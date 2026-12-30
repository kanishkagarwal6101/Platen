/**
 * PostgREST returns PGRST205 when a table is absent from the schema cache.
 * Postgres uses 42P01 for undefined_table. Those two mean migrations have not
 * been applied. Any other query error is a real failure and must surface.
 */
export function isMissingSchemaError(error: {
  code?: string;
  message?: string;
} | null): boolean {
  if (!error) {
    return false;
  }
  if (error.code === "PGRST205" || error.code === "42P01") {
    return true;
  }
  const message = error.message ?? "";
  return (
    message.includes("Could not find the table") ||
    message.includes("does not exist")
  );
}
