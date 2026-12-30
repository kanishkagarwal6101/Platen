import { z } from "zod";
import { JOB_STAGES } from "../pipeline/stages";

export const QUEUE_PAGE_SIZE = 20;

export const queueQuerySchema = z.object({
  q: z.string().trim().max(80).optional().default(""),
  stage: z.enum(JOB_STAGES).optional(),
  customer: z.string().trim().max(80).optional().default(""),
  product: z.string().uuid().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
});

export type QueueQuery = z.infer<typeof queueQuerySchema>;

export function parseQueueQuery(
  input: Record<string, string | string[] | undefined>,
): QueueQuery {
  const read = (key: string): string | undefined => {
    const value = input[key];
    const raw = Array.isArray(value) ? value[0] : value;
    return raw && raw.length > 0 ? raw : undefined;
  };
  const parsed = queueQuerySchema.safeParse({
    q: read("q") ?? "",
    stage: read("stage"),
    customer: read("customer") ?? "",
    product: read("product"),
    from: read("from"),
    to: read("to"),
    page: read("page") ?? "1",
  });
  if (!parsed.success) {
    return queueQuerySchema.parse({});
  }
  return parsed.data;
}

export function queueOffset(page: number, pageSize = QUEUE_PAGE_SIZE): number {
  return (page - 1) * pageSize;
}

export function queuePageCount(total: number, pageSize = QUEUE_PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / pageSize));
}
