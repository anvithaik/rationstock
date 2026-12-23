/**
 * The short code Next.js gives a server error (`error.digest`). The same code
 * is printed in the server log (Vercel → Logs), so a person can read it out
 * and the admin can find the real error. The message and stack trace are
 * never shown: in production they are hidden anyway, and they can contain
 * private details.
 *
 * Anything can be thrown, so the value is checked before it is read.
 */
export function errorDigest(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const digest = (error as { digest?: unknown }).digest;
  return typeof digest === "string" && digest.trim() !== ""
    ? digest.trim()
    : null;
}
