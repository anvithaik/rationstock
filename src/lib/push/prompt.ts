/**
 * Rules for helping people turn notifications on (decision, 2026-12-12):
 *
 *  1. A popup when the app opens (Home): "Get stock alerts on this phone?
 *     [Turn on] [Later]". Shown only when notifications are OFF on this
 *     device. "Later" (or closing it) hides it on this device for
 *     PUSH_CARD_SNOOZE_DAYS days.
 *  2. Auto ON: if this browser ALREADY allowed notifications (e.g. after a
 *     logout + login), subscribe again by itself, without asking.
 *     Never for someone who turned the switch OFF themselves on this device:
 *     we respect that choice.
 *
 * Browsers never let a website turn notifications on without the person
 * pressing "Allow" at least once, so a true "default ON" is impossible.
 *
 * Both choices are remembered in localStorage (per device, like push itself).
 */

export const PUSH_CARD_SNOOZE_DAYS = 7;

const SNOOZE_KEY = "rationstock:push-card-snoozed-until";
const OPT_OUT_KEY = "rationstock:push-opted-out";

const DAY_MS = 24 * 60 * 60 * 1000;

/** When a "Later" pressed at `now` stops hiding the card (ISO string). */
export function snoozeUntil(now: Date, days = PUSH_CARD_SNOOZE_DAYS): string {
  return new Date(now.getTime() + days * DAY_MS).toISOString();
}

/** Is the card still hidden by an earlier "Later"? Bad values = not hidden. */
export function isSnoozed(stored: string | null, now: Date): boolean {
  if (!stored) return false;
  const until = Date.parse(stored);
  return Number.isFinite(until) && until > now.getTime();
}

/** Subscribe by itself? Only if already allowed, not subscribed, not opted out. */
export function shouldAutoEnable({
  permission,
  subscribed,
  optedOut,
}: {
  permission: NotificationPermission;
  subscribed: boolean;
  optedOut: boolean;
}): boolean {
  return permission === "granted" && !subscribed && !optedOut;
}

// --- localStorage (browser only; private mode can throw, so never crash) ---

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Not remembered: the worst case is that the card shows again.
  }
}

/** Did the person turn the switch OFF themselves on this device? */
export const hasOptedOut = () => read(OPT_OUT_KEY) === "1";
export const setOptedOut = (optedOut: boolean) =>
  write(OPT_OUT_KEY, optedOut ? "1" : null);

export const isCardSnoozed = () => isSnoozed(read(SNOOZE_KEY), new Date());
export const snoozeCard = () => write(SNOOZE_KEY, snoozeUntil(new Date()));
