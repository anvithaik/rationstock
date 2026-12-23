"use client";

import { BellRingIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useT } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePushSubscription } from "@/hooks/use-push-subscription";
import {
  PUSH_CARD_SNOOZE_DAYS,
  hasOptedOut,
  isCardSnoozed,
  snoozeCard,
} from "@/lib/push/prompt";

/**
 * Popup when the customer opens the app (Home): "Get stock alerts on this
 * phone? [Turn on] [Later]" (user's choice: a popup, not a card).
 *
 * This is OUR popup, not the browser's. The browser's "Allow?" question
 * comes only after "Turn on": asked out of the blue, one "Block" press
 * blocks the site forever, and Chrome/iPhone hide or refuse such prompts.
 *
 * Shows only when notifications are OFF on this device, the person didn't
 * switch them off on purpose, and didn't press "Later" (or close it) in
 * the last PUSH_CARD_SNOOZE_DAYS days. Rules: src/lib/push/prompt.ts.
 */
export function EnablePushPrompt() {
  const t = useT();
  const { state, busy, enable } = usePushSubscription();
  // Read once on the client. On the server this is `true`, but nothing shows
  // there anyway: `state` starts as "loading" on both sides.
  const [hidden, setHidden] = useState(
    () => typeof window === "undefined" || hasOptedOut() || isCardSnoozed(),
  );

  const open = state === "off" && !hidden;

  async function turnOn() {
    const error = await enable();
    setHidden(true);
    if (error) toast.error(error);
    else toast.success(t("push.turnedOn"));
  }

  /** "Later", ✕, Esc or a tap outside: don't ask again for a while. */
  function later() {
    snoozeCard();
    setHidden(true);
    toast(t("push.laterToast", { days: PUSH_CARD_SNOOZE_DAYS }));
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) later();
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader className="items-center text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary/10">
            <BellRingIcon className="size-6 text-primary" aria-hidden />
          </span>
          <DialogTitle>{t("push.promptTitle")}</DialogTitle>
          <DialogDescription>{t("push.promptBody")}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button onClick={turnOn} disabled={busy} size="lg">
            {busy ? t("push.turningOn") : t("push.turnOn")}
          </Button>
          <Button variant="ghost" onClick={later} disabled={busy}>
            {t("common.later")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
