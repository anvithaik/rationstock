/**
 * The message our server puts inside a Web Push, and the service worker
 * reads back out. Shared by both sides so they always agree on the shape.
 *
 * Kept free of any Node/browser-only import: it is bundled into the service
 * worker (public/sw.js) AND used on the server (lib/push/send.ts).
 */
export type PushPayload = {
  /** Notification heading, e.g. "Rice arrived at ARD 1234". */
  title: string;
  /** Notification text. */
  body: string;
  /** In-app path to open when the notification is tapped, e.g. "/home". */
  url: string;
  /**
   * Same tag = the new notification REPLACES the old one instead of stacking
   * (e.g. one "stock reminder" per shop, not five).
   */
  tag?: string;
};

const FALLBACK: PushPayload = {
  title: "RationStock",
  body: "You have a new update.",
  url: "/",
};

// Web push services cap a payload at ~4 KB; trimming keeps us well inside it.
const MAX_TITLE = 120;
const MAX_BODY = 1000;

/**
 * Only allow paths inside our own site ("/home", "/dashboard?x=1").
 * Blocks "https://evil.com" and protocol-relative "//evil.com", so a
 * notification can never open some other website.
 */
export function safeInAppPath(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/\\")
  ) {
    return "/";
  }
  return value;
}

/**
 * Turn whatever arrived in the push into a safe PushPayload. Never throws:
 * a broken message still shows a generic notification (browsers punish a
 * push that shows nothing).
 */
export function parsePushPayload(data: unknown): PushPayload {
  if (!data || typeof data !== "object") return FALLBACK;
  const d = data as Record<string, unknown>;

  const title =
    typeof d.title === "string" && d.title.trim()
      ? d.title.trim().slice(0, MAX_TITLE)
      : FALLBACK.title;
  const body =
    typeof d.body === "string" && d.body.trim()
      ? d.body.trim().slice(0, MAX_BODY)
      : FALLBACK.body;
  const tag =
    typeof d.tag === "string" && d.tag ? d.tag.slice(0, 64) : undefined;

  return { title, body, url: safeInAppPath(d.url), ...(tag && { tag }) };
}
