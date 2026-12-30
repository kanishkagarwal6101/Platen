import { NextResponse } from "next/server";
import { apiError, IntegrationNotConfiguredError } from "@/server/http/errors";
import { PipelineError } from "@/server/pipeline/errors";
import { handleAuthRouteError } from "@/server/http/auth-response";

export function handlePipelineRouteError(error: unknown) {
  if (error instanceof PipelineError) {
    return NextResponse.json(apiError(error.code, error.message, error.details), {
      status: error.status,
    });
  }
  if (error instanceof IntegrationNotConfiguredError) {
    return NextResponse.json(apiError(error.code, error.message), { status: 503 });
  }
  return handleAuthRouteError(error);
}
