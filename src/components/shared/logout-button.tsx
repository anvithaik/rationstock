import { LogOut } from "lucide-react";

import { signOut } from "@/actions/auth";
import { Button } from "@/components/ui/button";

/**
 * Logout = a tiny <form> that calls the signOut Server Action.
 * A form works even before JavaScript has loaded (good on slow phones).
 */
export function LogoutButton() {
  return (
    <form action={signOut}>
      <Button type="submit" variant="ghost" aria-label="Log out">
        <LogOut aria-hidden />
        <span className="hidden sm:inline">Logout</span>
      </Button>
    </form>
  );
}
