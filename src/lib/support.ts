/**
 * Super Admin contact details, shown to suspended and rejected shop owners.
 * They come from optional env vars, so changing them needs a redeploy:
 *   NEXT_PUBLIC_SUPPORT_PHONE  e.g. 9847012345 or +91 98470 12345
 *                              (used for both Call and WhatsApp)
 *   NEXT_PUBLIC_SUPPORT_EMAIL  e.g. support@example.com
 * A button is hidden when its value is empty.
 */

export type SupportContact = {
  /** "+919847012345" for tel: links, or null. */
  phone: string | null;
  /** "919847012345" for wa.me links (digits only, with country code), or null. */
  whatsapp: string | null;
  email: string | null;
};

/** "98470 12345" / "+91 98470-12345" -> "919847012345"; null if not a number. */
export function normalizeIndianPhone(raw: string | undefined): string | null {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  return null;
}

export function getSupportContact(): SupportContact {
  // Written out in full: Next.js only inlines NEXT_PUBLIC_* it can see.
  const phone = normalizeIndianPhone(process.env.NEXT_PUBLIC_SUPPORT_PHONE);
  const email = (process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "").trim();
  return {
    phone: phone ? `+${phone}` : null,
    whatsapp: phone,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null,
  };
}
