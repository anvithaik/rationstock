"use client";

import { Loader2Icon, LogOut } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { signOut } from "@/actions/auth";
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
import { forgetDeviceOnLogout } from "@/lib/push/client";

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
export function LogoutButton() {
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
        render={<Button variant="ghost" aria-label="Log out" />}
      >
        <LogOut aria-hidden />
        <span className="hidden sm:inline">Logout</span>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Log out?</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to log out?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={logout} disabled={pending}>
            {pending && <Loader2Icon className="animate-spin" aria-hidden />}
            Log out
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
