import "server-only";

import { after } from "next/server";
import { getInternalSecret, getSiteUrl } from "@/server/env";

/** Ask the internal worker to continue a print run after the response is sent. */
async function postWorker(printRunId: string): Promise<void> {
  const secret = getInternalSecret();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (secret) {
    headers["x-internal-secret"] = secret;
  }
  try {
    await fetch(`${getSiteUrl()}/api/internal/print-worker`, {
      method: "POST",
      headers,
      body: JSON.stringify({ printRunId }),
    });
  } catch {
    // Status polling and the keep-alive cron restart a stalled run.
  }
}

export function kickPrintWorker(printRunId: string): void {
  try {
    after(() => postWorker(printRunId));
  } catch {
    void postWorker(printRunId);
  }
}
