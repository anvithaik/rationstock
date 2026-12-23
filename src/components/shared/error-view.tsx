"use client";

import {
  HomeIcon,
  RefreshCwIcon,
  TriangleAlertIcon,
  WifiOffIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";

import { useT } from "@/components/i18n/language-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { errorDigest } from "@/lib/utils/error-digest";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** navigator.onLine in the browser; "online" on the server. */
function useOnline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
}

/**
 * What every error.tsx shows (Phase 11C decision): a short message, "Try
 * again" and "Go to home". With no internet it says so instead and tries
 * again by itself when the connection is back. The error code (digest) is
 * shown small, so a person can report it; never the message or stack trace.
 */
export function ErrorView({
  error,
  retry,
  homeHref,
}: {
  error: unknown;
  /** Next.js: fetches and renders this part of the page again. */
  retry: () => void;
  /** Where "Go to home" leads in this part of the app. */
  homeHref: string;
}) {
  const t = useT();
  const online = useOnline();
  const code = errorDigest(error);

  // Kept in the browser console for debugging.
  useEffect(() => {
    console.error(error);
  }, [error]);

  // Offline → online: try again by itself (the cause was the connection).
  useEffect(() => {
    if (online) return;
    const onOnline = () => retry();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [online, retry]);

  const Icon = online ? TriangleAlertIcon : WifiOffIcon;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-12 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="size-8" aria-hidden />
      </span>
      <div role="alert" className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">
          {online ? t("errors.title") : t("errors.offlineTitle")}
        </h1>
        <p className="text-muted-foreground">
          {online ? t("errors.body") : t("errors.offlineBody")}
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="lg" onClick={() => retry()}>
          <RefreshCwIcon aria-hidden />
          {t("errors.tryAgain")}
        </Button>
        <Link
          href={homeHref}
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          <HomeIcon aria-hidden />
          {t("errors.goHome")}
        </Link>
      </div>
      {code && (
        <p className="font-mono text-xs text-muted-foreground">
          {t("errors.code", { code })}
        </p>
      )}
    </main>
  );
}
