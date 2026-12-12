/**
 * Browser-side push helpers (used by the "Notifications on this phone"
 * switch and by logout). Never import this on the server.
 */
import { getPublicEnv } from "@/lib/env";

export type PushSupport =
  /** Browser has no push at all (old browser, in-app WebView…). */
  | "unsupported"
  /** iPhone/iPad Safari: push works only after "Add to Home Screen". */
  | "ios-needs-install"
  | "ok";

export function detectPushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const ua = navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    // iPadOS 13+ says "Macintosh" but has a touch screen.
    (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  const hasApis =
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;

  if (isIos && !standalone) return "ios-needs-install";
  return hasApis ? "ok" : "unsupported";
}

/**
 * The registered service worker, or null.
 * (Null in `next dev`: the worker exists only after `npm run build`.)
 * We don't use `navigator.serviceWorker.ready`: it waits FOREVER when no
 * worker is registered.
 */
export async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  if (!reg) return null;
  if (reg.active) return reg;
  // Just installed: wait (max 5 s) for it to become active.
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
  ]);
}

export async function getCurrentSubscription(): Promise<PushSubscription | null> {
  const reg = await getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

/** The VAPID public key is base64url text; the browser wants raw bytes. */
export function base64UrlToBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function post(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new Error(data?.message ?? "Something went wrong. Please try again.");
  }
}

/**
 * Ask permission → subscribe this browser → tell our server.
 * Throws an Error with a user-friendly message on failure.
 */
export async function enablePush(): Promise<void> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      "Notifications are blocked. Allow them in your browser settings.",
    );
  }
  const reg = await getRegistration();
  if (!reg) {
    throw new Error(
      "Notifications need the installed app. Please reload and try again.",
    );
  }
  const subscription =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true, // every push must show a notification
      applicationServerKey: base64UrlToBytes(
        getPublicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      ),
    }));
  await post("/api/push/subscribe", subscription.toJSON());
}

/** Unsubscribe this browser and tell our server to forget it. */
export async function disablePush(): Promise<void> {
  const subscription = await getCurrentSubscription();
  if (!subscription) return;
  const { endpoint } = subscription;
  await subscription.unsubscribe();
  await post("/api/push/unsubscribe", { endpoint });
}

/**
 * On logout: this phone must stop getting the logged-out person's
 * notifications (shared family phone). Runs BEFORE the session is cleared,
 * so the server still knows whose row to delete. Best effort: never blocks
 * logout for more than 3 s.
 */
export async function forgetDeviceOnLogout(): Promise<void> {
  try {
    await Promise.race([
      disablePush(),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
  } catch {
    // Logging out matters more than cleanup; a dead row is removed later
    // when a push to it fails with 410.
  }
}
