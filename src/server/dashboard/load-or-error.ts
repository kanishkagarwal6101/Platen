import "server-only";

import { PipelineError } from "@/server/pipeline/errors";

export async function loadDashboard<T>(
  loader: () => Promise<T>,
): Promise<{ ok: true; data: T } | { ok: false; message: string }> {
  try {
    return { ok: true, data: await loader() };
  } catch (error) {
    if (error instanceof PipelineError) {
      return { ok: false, message: error.message };
    }
    throw error;
  }
}
