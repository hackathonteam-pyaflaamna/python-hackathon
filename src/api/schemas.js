import { z } from 'zod';

/** Runtime guards for untyped DRF payloads. */
export const slotSchema = z.object({
  id: z.string(),
  type: z.string(),
  internId: z.string().nullable().optional(),
  internName: z.string().nullable().optional(),
  status: z.string(),
  advisorName: z.string().nullable().optional(),
});
export const sessionDaySchema = z.object({
  id: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dayType: z.string(),
  status: z.string(),
  slots: z.array(slotSchema),
});
export const extensionRequestSchema = z.object({
  id: z.string(),
  internId: z.string(),
  internName: z.string(),
  date: z.string(),
  reason: z.string(),
  note: z.string().nullable().optional(),
  status: z.string(),
  extensionsUsed: z.number(),
});
export const notificationSchema = z.object({
  id: z.string(),
  recipientId: z.string(),
  title: z.string(),
  body: z.string(),
  read: z.boolean(),
  href: z.string(),
});

/** Parse a list and surface a useful error at the API boundary. @param {import('zod').ZodType} schema @param {unknown} payload @returns {unknown[]} */
export function parseList(schema, payload) {
  const result = z.array(schema).safeParse(payload);
  if (!result.success) {
    throw new Error(
      `API response did not match expected shape: ${result.error.issues[0]?.path.join('.') || 'response'}`,
    );
  }
  return result.data;
}
