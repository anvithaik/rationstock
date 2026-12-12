import { z } from "zod";

import { CARD_TYPES, LANGUAGES } from "@/lib/constants";
import { STOCK_STATUSES } from "@/lib/validations/stock";

/**
 * Offline stock snapshot (Phase 9).
 *
 * Every time the customer's Home page shows stock, we keep a small copy of it
 * in the browser (localStorage). When the phone has no internet, the service
 * worker opens the /offline page, and that page shows this copy with the time
 * it was saved: "last known stock", not live stock.
 *
 * Only the customer's own shop + stock is kept (no personal details), and it
 * is deleted on logout.
 */

export const SNAPSHOT_KEY = "rationstock:offline-snapshot";

const snapshotSchema = z.object({
  version: z.literal(1),
  savedAt: z.iso.datetime({ offset: true }),
  shopName: z.string().min(1).max(200),
  myCard: z.enum(CARD_TYPES),
  language: z.enum(LANGUAGES),
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        name_en: z.string(),
        name_ml: z.string(),
      }),
    )
    .max(200),
  cells: z
    .array(
      z.object({
        id: z.string().min(1),
        item_id: z.string().min(1),
        card_type: z.enum(CARD_TYPES),
        quantity: z.number().nullable(),
        unit: z.string().nullable(),
        status: z.enum(STOCK_STATUSES),
        expected_date: z.string().nullable(),
        updated_at: z.string().min(1),
      }),
    )
    .max(2000),
});

export type OfflineSnapshot = z.infer<typeof snapshotSchema>;

/** The part of `Storage` we use, so tests can pass a fake. */
type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Reads a saved snapshot; anything broken or from an old version → null. */
export function parseSnapshot(raw: string | null): OfflineSnapshot | null {
  if (!raw) return null;
  try {
    const result = snapshotSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null; // not JSON
  }
}

/** Browser storage, or null where there is none (server, private mode errors). */
function browserStore(): KeyValueStore | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function saveSnapshot(
  snapshot: Omit<OfflineSnapshot, "version">,
  store: KeyValueStore | null = browserStore(),
): void {
  if (!store) return;
  try {
    store.setItem(SNAPSHOT_KEY, JSON.stringify({ version: 1, ...snapshot }));
  } catch {
    // Storage full or blocked: offline view is a nice-to-have, never an error.
  }
}

export function loadSnapshot(
  store: KeyValueStore | null = browserStore(),
): OfflineSnapshot | null {
  if (!store) return null;
  try {
    return parseSnapshot(store.getItem(SNAPSHOT_KEY));
  } catch {
    return null;
  }
}

export function clearSnapshot(
  store: KeyValueStore | null = browserStore(),
): void {
  try {
    store?.removeItem(SNAPSHOT_KEY);
  } catch {
    // ignore
  }
}
