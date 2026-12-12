/**
 * Shop-owner saves need the internet (Phase 9 decision: no offline queue).
 * Each save button calls `blockIfOffline()` first, so the owner sees a clear
 * message instead of a long spinner and a vague error.
 *
 * `navigator.onLine === false` is reliable ("definitely no network");
 * `true` only means "probably online", so the server call can still fail —
 * that case is already handled by each form's normal error message.
 */
export const OFFLINE_SAVE_MESSAGE =
  "No internet connection. Connect to the internet and try again — nothing was saved.";

export function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}
