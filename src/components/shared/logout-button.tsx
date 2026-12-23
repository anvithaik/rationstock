"use client";

import { Loader2Icon, LogOut } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { signOut } from "@/actions/auth";
import { useT } from "@/components/i18n/language-provider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { clearSnapshot } from "@/lib/offline/snapshot";
import { forgetDeviceOnLogout } from "@/lib/push/client";
import { cn } from "@/lib/utils";

/** Ghost button on the red header/sidebar. */
const ON_DARK =
  "text-white hover:bg-white/15 hover:text-white aria-expanded:bg-white/15 aria-expanded:text-white";

/**
 * Logout, with a simple "Log out?" confirmation first (user's choice,
 * 2026-12-12), so a stray tap on a phone doesn't log people out.
 * Used in the header for every role and on the customer Profile page.
 *
 * Phase 8: before signing out, this phone's push subscription is removed,
 * so a shared phone stops getting the logged-out person's notifications.
 * (This must happen while still logged in — the server checks who owns
 * the row.) It gives up after 3 s, so logout is never stuck.
 */
export function LogoutButton({
  tone = "default",
  wide = false,
}: {
  /** "onDark": white text, for the red header and sidebar. */
  tone?: "default" | "onDark";
  /** Full width with the word always shown (sidebar). */
  wide?: boolean;
} = {}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function logout() {
    startTransition(async () => {
      await forgetDeviceOnLogout();
      const result = await signOut();
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      // Phase 9: forget the offline stock copy kept on this phone.
      clearSnapshot();
      // A full page load, not a client-side jump: nothing of the previous
      // person's pages stays in the browser's memory. It lands on the
      // "Get started" page (user's choice, 2026-12-12); Back from there
      // reloads the old page (BackCacheGuard) and proxy.ts sends it to /login.
      window.location.replace("/");
      // Keep the spinner until the new page has loaded.
      await new Promise(() => {});
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <AlertDialogTrigger
        render={
          <Button
            variant="ghost"
            aria-label={t("logout.confirm")}
            className={cn(
              tone === "onDark" && ON_DARK,
              wide && "w-full justify-start",
            )}
          />
        }
      >
        <LogOut aria-hidden />
        <span className={cn(!wide && "hidden sm:inline")}>
          {t("logout.button")}
        </span>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("logout.title")}</AlertDialogTitle>
          <AlertDialogDescription>{t("logout.body")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            {t("common.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction onClick={logout} disabled={pending}>
            {pending && <Loader2Icon className="animate-spin" aria-hidden />}
            {t("logout.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
