import { z } from "zod";

const errorBodySchema = z.object({ error: z.object({ message: z.string().min(1) }) });

/** The server's own explanation when it sent one, otherwise the fallback. */
export async function apiMessage(response: Response, fallback: string): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  const parsed = errorBodySchema.safeParse(body);
  return parsed.success ? parsed.data.error.message : fallback;
}
