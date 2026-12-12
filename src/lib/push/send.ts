import "server-only";

// web-push v4 is an ES module with NAMED exports only (no default export).
import { sendNotification, setVapidDetails, WebPushError } from "web-push";

import { getPushEnv } from "@/lib/env.server";
import { chunk, isGoneSubscription, runWithLimit } from "@/lib/push/batch";
import type { PushPayload } from "@/lib/push/payload";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Sends Web Push notifications (server only).
 *
 * How Web Push works (the "post office" picture):
 *   1. Each browser that allowed notifications gave us an address
 *      (endpoint) + a lock (p256dh/auth keys) → stored in push_subscriptions.
 *   2. web-push locks (encrypts) our message with those keys and signs it
 *      with OUR VAPID key, then hands it to the browser's push service
 *      (Google FCM / Mozilla / Apple).
 *   3. The push service delivers it to the phone; our service worker
 *      (src/app/sw.ts) shows it.
 *
 * ⚠️ Uses the service-role client to read OTHER users' subscriptions.
 * Callers must check permission first (e.g. "is this the shop's owner?").
 */

/** One person and the message for them (already in their language). */
export type PushTarget = { userId: string; payload: PushPayload };

export type PushResult = {
  /** People we tried to reach. */
  people: number;
  /** Devices that accepted the push. */
  sent: number;
  /** Devices that failed for a temporary reason. */
  failed: number;
  /** Dead subscriptions removed (404/410). */
  removed: number;
};

const USERS_PER_QUERY = 200;
const PARALLEL_SENDS = 20;
// Stock news is stale after half a day: the push service may drop it then.
const TTL_SECONDS = 12 * 60 * 60;

let vapidReady = false;
function setupVapid() {
  if (vapidReady) return;
  // Only the VAPID values are checked here, so push also works in
  // development before the Gemini keys exist.
  const env = getPushEnv();
  setVapidDetails(
    env.VAPID_SUBJECT,
    env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY,
  );
  vapidReady = true;
}

export async function sendPush(targets: PushTarget[]): Promise<PushResult> {
  const result: PushResult = { people: 0, sent: 0, failed: 0, removed: 0 };

  // One message per person (if the same person is listed twice, last wins).
  const byUser = new Map<string, PushPayload>();
  for (const t of targets) byUser.set(t.userId, t.payload);
  result.people = byUser.size;
  if (byUser.size === 0) return result;

  setupVapid();
  const admin = createAdminClient();
  const dead: string[] = [];

  for (const userIds of chunk([...byUser.keys()], USERS_PER_QUERY)) {
    const { data: subs, error } = await admin
      .from("push_subscriptions")
      .select("user_id, endpoint, p256dh, auth")
      .in("user_id", userIds);
    if (error) {
      console.error("Loading push subscriptions failed", error.message);
      continue;
    }

    await runWithLimit(subs ?? [], PARALLEL_SENDS, async (sub) => {
      const payload = byUser.get(sub.user_id);
      if (!payload) return;
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload),
          { TTL: TTL_SECONDS, timeout: 10_000 },
        );
        result.sent++;
      } catch (err) {
        const status = err instanceof WebPushError ? err.statusCode : undefined;
        if (isGoneSubscription(status)) {
          dead.push(sub.endpoint);
        } else {
          result.failed++;
          console.error(
            "Push failed",
            status ?? (err instanceof Error ? err.message : err),
          );
        }
      }
    });
  }

  // Clean up dead browsers so the next send is faster.
  for (const endpoints of chunk(dead, USERS_PER_QUERY)) {
    const { error, count } = await admin
      .from("push_subscriptions")
      .delete({ count: "exact" })
      .in("endpoint", endpoints);
    if (error) {
      console.error("Removing dead push subscriptions failed", error.message);
    } else {
      result.removed += count ?? 0;
    }
  }

  return result;
}
