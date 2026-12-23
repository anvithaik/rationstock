"use client";

import { BellIcon, BellOffIcon } from "lucide-react";
import { useId } from "react";
import { toast } from "sonner";

import { useT } from "@/components/i18n/language-provider";
import { Switch } from "@/components/ui/switch";
import {
  usePushSubscription,
  type PushState,
} from "@/hooks/use-push-subscription";
import type { TKey } from "@/lib/i18n/translate";

const PURPOSE = {
  customer: "push.purposeCustomer",
  owner: "push.purposeOwner",
} as const satisfies Record<string, TKey>;

const HELP: Partial<Record<PushState, TKey>> = {
  unsupported: "push.unsupported",
  "ios-needs-install": "push.iosInstall",
  "no-worker": "push.noWorker",
  denied: "push.denied",
};

/**
 * "Notifications on this phone" switch. Used on the customer Notifications
 * and Profile pages and on the owner dashboard.
 */
export function PushToggle({ audience }: { audience: keyof typeof PURPOSE }) {
  const t = useT();
  const { state, busy, enable, disable } = usePushSubscription();
  const id = useId();
  const on = state === "on";
  const canToggle = state === "on" || state === "off";
  const help = HELP[state];

  async function onCheckedChange(checked: boolean) {
    const error = await (checked ? enable() : disable());
    if (error) toast.error(error);
    else toast.success(checked ? t("push.turnedOn") : t("push.turnedOff"));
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
            {t("push.title")}
          </label>
          <p className="text-sm text-muted-foreground">
            {t(PURPOSE[audience])}
          </p>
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
          {t(help)}
        </p>
      )}
    </section>
  );
}
