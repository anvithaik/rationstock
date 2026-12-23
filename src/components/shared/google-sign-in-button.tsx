"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useT } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";

/**
 * "Continue with Google". Supabase sends the browser to Google; after the
 * user agrees, Google -> Supabase -> our /auth/callback route.
 *
 * Phase 11D (Lighthouse): the Supabase client (and Zod, via env.ts) is
 * loaded only when the button is pressed, not with the page — about 90 KB
 * less JavaScript before the login page can be used.
 */
export function GoogleSignInButton() {
  const t = useT();
  const [pending, setPending] = useState(false);

  async function handleClick() {
    setPending(true);
    let error: unknown = null;
    try {
      const { createClient } = await import("@/lib/supabase/client");
      ({ error } = await createClient().auth.signInWithOAuth({
        provider: "google",
        // window.location.origin = http://localhost:3000 locally, the Vercel URL
        // in production — so the same code works in both places.
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      }));
    } catch (loadError) {
      // e.g. no internet: the client code could not be downloaded.
      error = loadError;
    }

    // On success the browser is already navigating to Google.
    if (error) {
      toast.error(t("login.googleFailed"));
      setPending(false);
    }
  }

  return (
    <Button
      size="lg"
      variant="outline"
      className="w-full"
      onClick={handleClick}
      disabled={pending}
    >
      {pending ? (
        <Loader2 className="animate-spin" aria-hidden />
      ) : (
        <GoogleLogo />
      )}
      {t("login.continueGoogle")}
    </Button>
  );
}

/** The multicolour Google "G" (decorative). */
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"
      />
      <path
        fill="#FBBC05"
        d="M10.6 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.5 0 11.9-2.1 15.8-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.4 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"
      />
    </svg>
  );
}
