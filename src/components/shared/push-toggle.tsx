"use client";

import { BellIcon, BellOffIcon } from "lucide-react";
import { useId } from "react";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import {
  usePushSubscription,
  type PushState,
} from "@/hooks/use-push-subscription";

const PURPOSE = {
  customer: "Get a message when stock arrives or your shop has a holiday.",
  owner: "Get a reminder when you haven't updated stock for a day.",
} as const;

const HELP: Partial<Record<PushState, string>> = {
  unsupported:
    "This browser can't show notifications. Try Chrome on Android, or the latest Safari.",
  "ios-needs-install":
    "On iPhone: tap Share → “Add to Home Screen”, open RationStock from the home screen, then turn this on.",
  "no-worker":
    "Notifications work only in the installed/production app (not in development mode).",
  denied:
    "Notifications are blocked for this site. Allow them in your browser's site settings, then reload.",
};

/**
 * "Notifications on this phone" switch. Used on the customer Notifications
 * and Profile pages and on the owner dashboard.
 */
export function PushToggle({ audience }: { audience: keyof typeof PURPOSE }) {
  const { state, busy, enable, disable } = usePushSubscription();
  const id = useId();
  const on = state === "on";
  const canToggle = state === "on" || state === "off";
  const help = HELP[state];

  async function onCheckedChange(checked: boolean) {
    const error = await (checked ? enable() : disable());
    if (error) toast.error(error);
    else
      toast.success(
        checked ? "Notifications turned on" : "Notifications turned off",
      );
  }

  return (
    <section className="flex flex-col gap-2 rounded-xl border bg-card p-4">
      <div className="flex items-center gap-3">
        {on ? (
          <BellIcon className="size-5 shrink-0 text-primary" aria-hidden />
        ) : (
          <BellOffIcon
            className="size-5 shrink-0 text-muted-foreground"
            aria-hidden
          />
        )}
        <div className="min-w-0 flex-1">
          <label htmlFor={id} className="font-medium">
            Notifications on this phone
          </label>
          <p className="text-sm text-muted-foreground">{PURPOSE[audience]}</p>
        </div>
        <Switch
          id={id}
          checked={on}
          disabled={!canToggle || busy}
          onCheckedChange={onCheckedChange}
          aria-busy={busy || state === "loading"}
        />
      </div>
      {help && (
        <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          {help}
        </p>
      )}
    </section>
  );
}
