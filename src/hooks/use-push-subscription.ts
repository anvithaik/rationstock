"use client";

import { useCallback, useEffect, useState } from "react";

import { useT } from "@/components/i18n/language-provider";
import {
  detectPushSupport,
  disablePush,
  enablePush,
  getCurrentSubscription,
  getRegistration,
} from "@/lib/push/client";
import { hasOptedOut, setOptedOut, shouldAutoEnable } from "@/lib/push/prompt";

/**
 * One auto-subscribe at a time, even if two components use this hook on the
 * same page. Cleared when done, so after a logout + login (no full page
 * reload) the next person is subscribed again.
 */
let autoEnabling: Promise<void> | null = null;

function autoEnable(): Promise<void> {
  autoEnabling ??= enablePush()
    .catch(() => {
      // Silent: the switch simply stays OFF and the person can try it.
    })
    .finally(() => {
      autoEnabling = null;
    });
  return autoEnabling;
}

/**
 * The state of push notifications ON THIS DEVICE.
 * (Push is per browser: turning it on on your phone doesn't turn it on on
 * your laptop.)
 */
export type PushState =
  | "loading"
  | "unsupported" // browser can't do push
  | "ios-needs-install" // iPhone: Add to Home Screen first
  | "no-worker" // service worker missing (e.g. `next dev`)
  | "denied" // user blocked notifications in browser settings
  | "off"
  | "on";

export function usePushSubscription() {
  const t = useT();
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const support = detectPushSupport();
    if (support !== "ok") return setState(support);
    if (Notification.permission === "denied") return setState("denied");
    if (!(await getRegistration())) return setState("no-worker");
    let sub = await getCurrentSubscription();
    // Already allowed on this device (e.g. logged out and in again): turn it
    // back on by itself, unless the person switched it off on purpose.
    if (
      shouldAutoEnable({
        permission: Notification.permission,
        subscribed: sub !== null,
        optedOut: hasOptedOut(),
      })
    ) {
      await autoEnable();
      sub = await getCurrentSubscription();
    }
    setState(sub && Notification.permission === "granted" ? "on" : "off");
  }, []);

  useEffect(() => {
    // Reads browser-only APIs, so it must run after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync with browser state
    void refresh();
  }, [refresh]);

  const run = useCallback(
    async (action: () => Promise<void>) => {
      setBusy(true);
      try {
        await action();
        return null;
      } catch (error) {
        // Messages from lib/push/client are i18n keys.
        return t.maybe(
          error instanceof Error ? error.message : "common.tryAgain",
        );
      } finally {
        await refresh();
        setBusy(false);
      }
    },
    [refresh, t],
  );

  return {
    state,
    busy,
    /** Returns an error message, or null on success. */
    enable: () =>
      run(async () => {
        await enablePush();
        setOptedOut(false);
      }),
    /** The person's own choice: remembered, so auto ON won't undo it. */
    disable: () =>
      run(async () => {
        await disablePush();
        setOptedOut(true);
      }),
  };
}
