"use client";

import { RefreshCwIcon, TriangleAlertIcon } from "lucide-react";
import { useEffect } from "react";

import { buttonVariants } from "@/components/ui/button";
import { errorDigest } from "@/lib/utils/error-digest";

import "./globals.css";

/**
 * Last safety net (Phase 11C): shown only when the ROOT layout itself fails.
 * It replaces the whole page, so it has its own <html>/<body> and no
 * providers. The language cookie is not read here (the provider is the part
 * that may have failed), so the text is in both languages.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const code = errorDigest(error);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-svh flex-col antialiased">
        <title>Something went wrong · RationStock</title>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-12 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
            <TriangleAlertIcon className="size-8" aria-hidden />
          </span>
          <div role="alert" className="flex flex-col gap-2">
            <h1 className="text-2xl font-bold">Something went wrong</h1>
            <p lang="ml" className="text-lg font-semibold">
              എന്തോ പിശക് പറ്റി
            </p>
            <p className="text-muted-foreground">
              RationStock couldn&apos;t load. Please try again in a moment.
            </p>
            <p lang="ml" className="text-muted-foreground">
              RationStock തുറക്കാൻ പറ്റിയില്ല. അല്പം കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കൂ.
            </p>
          </div>
          <button
            type="button"
            onClick={() => retry()}
            className={buttonVariants({ size: "lg" })}
          >
            <RefreshCwIcon aria-hidden />
            Try again · വീണ്ടും ശ്രമിക്കുക
          </button>
          {code && (
            <p className="font-mono text-xs text-muted-foreground">
              Error code: {code}
            </p>
          )}
        </main>
      </body>
    </html>
  );
}
