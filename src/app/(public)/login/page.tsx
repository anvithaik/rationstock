import type { Metadata } from "next";
import { Suspense } from "react";

import { LanguageToggle } from "@/components/i18n/language-toggle";
import { BrandMark } from "@/components/shared/brand-logo";
import { GoogleSignInButton } from "@/components/shared/google-sign-in-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { APP_NAME, APP_TAGLINE, APP_TAGLINE_ML } from "@/lib/constants";
import { getT } from "@/lib/i18n/server";
import type { TKey } from "@/lib/i18n/translate";

export const metadata: Metadata = { title: "Login" };

const ERROR_MESSAGES: Record<string, TKey> = {
  cancelled: "login.cancelled",
};
const DEFAULT_ERROR: TKey = "login.failed";

/**
 * /login — one button for everyone (card holders, shop owners, admin).
 * proxy.ts sends people who are already logged in to their own home.
 */
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const t = await getT();
  return (
    <main className="rs-stagger relative mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-12">
      <div className="absolute top-4 right-4">
        <LanguageToggle />
      </div>
      <div className="flex flex-col gap-2 text-center">
        <BrandMark className="rs-float mx-auto size-20" />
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
        {t("login.everyone")}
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
  const t = await getT();
  return (
    <Alert variant="destructive" role="alert">
      <AlertDescription>
        {t((code && ERROR_MESSAGES[code]) || DEFAULT_ERROR)}
      </AlertDescription>
    </Alert>
  );
}
