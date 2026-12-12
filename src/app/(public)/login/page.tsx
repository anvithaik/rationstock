import type { Metadata } from "next";
import { Suspense } from "react";

import { BrandMark } from "@/components/shared/brand-logo";
import { GoogleSignInButton } from "@/components/shared/google-sign-in-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { APP_NAME, APP_TAGLINE, APP_TAGLINE_ML } from "@/lib/constants";

export const metadata: Metadata = { title: "Login" };

const ERROR_MESSAGES: Record<string, string> = {
  cancelled: "Login was cancelled. Please try again.",
};
const DEFAULT_ERROR = "Login failed. Please try again.";

/**
 * /login — one button for everyone (card holders, shop owners, admin).
 * proxy.ts sends people who are already logged in to their own home.
 */
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-12">
      <div className="flex flex-col gap-2 text-center">
        <BrandMark className="mx-auto size-20" />
        <h1 className="text-3xl font-bold text-primary">{APP_NAME}</h1>
        <p className="text-lg">{APP_TAGLINE}</p>
        <p lang="ml" className="text-muted-foreground">
          {APP_TAGLINE_ML}
        </p>
      </div>

      {/* Reading the URL (?error=...) is request data, so it streams in
          behind a Suspense boundary; the rest of the page is static. */}
      <Suspense fallback={null}>
        <LoginError searchParams={searchParams} />
      </Suspense>

      <GoogleSignInButton />

      <p className="text-center text-sm text-muted-foreground">
        Card holders, shop owners and admins all log in with Google.
      </p>
    </main>
  );
}

async function LoginError({
  searchParams,
}: {
  searchParams: PageProps<"/login">["searchParams"];
}) {
  const { error } = await searchParams;
  if (!error) return null;

  const code = Array.isArray(error) ? error[0] : error;
  return (
    <Alert variant="destructive" role="alert">
      <AlertDescription>
        {ERROR_MESSAGES[code] ?? DEFAULT_ERROR}
      </AlertDescription>
    </Alert>
  );
}
