import { z } from 'zod';

/** A numeric id in a path. */
export const idParam = z.coerce
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER);

/** Cursor paging: newest first, `cursor` is the last id of the previous page. */
export const pageQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.coerce.number().int().positive().optional(),
});
export type PageQuery = z.infer<typeof pageQuery>;

export interface Page<T> {
  items: T[];
  nextCursor: number | null;
}

/** Rows fetched with limit + 1: the extra one says there's another page. */
export function toPage<T extends { id: number }>(
  rows: T[],
  limit: number,
): Page<T> {
  const items = rows.slice(0, limit);
  return {
    items,
    nextCursor: rows.length > limit ? (items.at(-1)?.id ?? null) : null,
  };
}

/** Money in a request: up to 8 digits and 2 decimals, sent as a string or number. */
export const moneyInput = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .pipe(
    z.string().regex(/^\d{1,8}(\.\d{1,2})?$/, 'Must be an amount like 99.00'),
  );

/** Philippine-style phone numbers and similar: digits, spaces, + - ( ). */
export const phone = z
  .string()
  .trim()
  .regex(/^\+?[\d\s()-]{7,20}$/, 'Must be a phone number');

export const httpUrl = z
  .string()
  .trim()
  .max(255)
  .url()
  .refine((u) => /^https?:\/\//.test(u), 'Must be an http(s) URL');

/** An http(s) link, or a file served by this API at /images/<name>. */
export const imageRef = z.union([
  httpUrl,
  z
    .string()
    .trim()
    .regex(/^\/images\/[\w-]+\.(png|jpe?g|webp)$/, 'Must be an image link'),
]);

export const password = z.string().min(8).max(128);
