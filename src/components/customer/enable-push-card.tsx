"use client";

import { BellRingIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { usePushSubscription } from "@/hooks/use-push-subscription";
import {
  PUSH_CARD_SNOOZE_DAYS,
  hasOptedOut,
  isCardSnoozed,
  snoozeCard,
} from "@/lib/push/prompt";

/**
 * Home page card: "Get stock alerts on this phone? [Turn on] [Later]".
 * Shows only when notifications are OFF on this device, the person didn't
 * switch them off on purpose, and didn't press "Later" recently.
 * (Rules: src/lib/push/prompt.ts.)
 */
export function EnablePushCard() {
  const { state, busy, enable } = usePushSubscription();
  // Read once on the client. On the server this is `true`, but nothing shows
  // there anyway: `state` starts as "loading" on both sides.
  const [hidden, setHidden] = useState(
    () => typeof window === "undefined" || hasOptedOut() || isCardSnoozed(),
  );

  if (state !== "off" || hidden) return null;

  async function turnOn() {
    const error = await enable();
    if (error) toast.error(error);
    else toast.success("Notifications turned on");
  }

  function later() {
    snoozeCard();
    setHidden(true);
    toast(
      `OK. You can turn them on any time from Notifications. We'll ask again in ${PUSH_CARD_SNOOZE_DAYS} days.`,
    );
  }

  return (
    <section
      aria-labelledby="enable-push-title"
      className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4"
    >
      <div className="flex items-start gap-3">
        <BellRingIcon
          className="mt-0.5 size-5 shrink-0 text-primary"
          aria-hidden
        />
        <div className="min-w-0">
          <h2 id="enable-push-title" className="font-semibold">
            Get stock alerts on this phone?
          </h2>
          <p className="text-sm text-muted-foreground">
            We&apos;ll tell you when stock arrives or your shop has a holiday.
            You don&apos;t have to open the app to check.
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        <Button onClick={turnOn} disabled={busy}>
          {busy ? "Turning on…" : "Turn on"}
        </Button>
        <Button variant="ghost" onClick={later} disabled={busy}>
          Later
        </Button>
      </div>
    </section>
  );
}
