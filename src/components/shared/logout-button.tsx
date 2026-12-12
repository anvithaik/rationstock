"use client";

import { LogOut } from "lucide-react";

import { signOut } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { forgetDeviceOnLogout } from "@/lib/push/client";

/**
 * Logout = a tiny <form> that calls the signOut Server Action.
 *
 * Phase 8: before signing out, this phone's push subscription is removed,
 * so a shared phone stops getting the logged-out person's notifications.
 * (This must happen while still logged in — the server checks who owns
 * the row.) It gives up after 3 s, so logout is never stuck.
 */
export function LogoutButton() {
  async function logout() {
    await forgetDeviceOnLogout();
    await signOut();
  }

  return (
    <form action={logout}>
      <Button type="submit" variant="ghost" aria-label="Log out">
        <LogOut aria-hidden />
        <span className="hidden sm:inline">Logout</span>
      </Button>
    </form>
  );
}
