"use client";

import { DownloadIcon, ShareIcon, SquarePlusIcon } from "lucide-react";
import { useSyncExternalStore } from "react";

import { useT } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  installMode,
  isIosDevice,
  type InstallMode,
} from "@/lib/pwa/install-mode";
import { cn } from "@/lib/utils";

/** Chrome's install popup event (not in TypeScript's DOM types yet). */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

// ── A tiny store, outside React ───────────────────────────────────────────
// Chrome may fire "beforeinstallprompt" very early, before the header has
// rendered, so we listen as soon as this file loads in the browser.
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // keep Chrome's own mini-bar away; we show a button
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installed = true;
    notify();
  });
}

const STANDALONE = "(display-mode: standalone)";

function subscribe(listener: () => void) {
  listeners.add(listener);
  const media = window.matchMedia(STANDALONE);
  media.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", listener);
  };
}

function currentMode(): InstallMode {
  return installMode({
    standalone:
      window.matchMedia(STANDALONE).matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    installed,
    canPrompt: deferredPrompt !== null,
    ios: isIosDevice(
      navigator.userAgent,
      navigator.platform,
      navigator.maxTouchPoints,
    ),
  });
}

/**
 * "Install" in the top bar (Phase 9): puts RationStock on the home screen
 * like an app. Hidden when it is already installed or can't be installed.
 */
export function InstallButton({
  tone = "default",
  wide = false,
}: {
  /** "onDark": white outline, for the red header and sidebar. */
  tone?: "default" | "onDark";
  /** Full width with the word always shown (sidebar). */
  wide?: boolean;
} = {}) {
  const t = useT();
  const mode = useSyncExternalStore(subscribe, currentMode, () => "hidden");
  const look = cn(
    tone === "onDark" &&
      "border-white/50 bg-transparent text-white hover:bg-white/15 hover:text-white aria-expanded:bg-white/15 aria-expanded:text-white",
    wide && "w-full justify-start",
  );
  const label = (
    <span className={cn(!wide && "hidden sm:inline")}>
      {t("install.button")}
    </span>
  );

  if (mode === "hidden") return null;

  if (mode === "prompt") {
    return (
      <Button
        variant="outline"
        aria-label={t("install.button")}
        className={look}
        onClick={async () => {
          const event = deferredPrompt;
          if (!event) return;
          // The popup can be used only once; Chrome sends a new event later
          // if the person said "not now".
          deferredPrompt = null;
          notify();
          await event.prompt();
        }}
      >
        <DownloadIcon aria-hidden />
        {label}
      </Button>
    );
  }

  // iPhone / iPad: Safari has no install popup, so explain the two taps.
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            aria-label={t("install.button")}
            className={look}
          />
        }
      >
        <DownloadIcon aria-hidden />
        {label}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("install.title")}</DialogTitle>
          <DialogDescription>{t("install.body")}</DialogDescription>
        </DialogHeader>
        <ol className="flex flex-col gap-3 text-sm">
          <li className="flex items-center gap-2">
            <span className="font-semibold">1.</span>
            {t("install.step1Before")}
            <ShareIcon
              className="size-5 text-primary"
              aria-label={t("install.share")}
            />
            {t("install.step1After")}
          </li>
          <li className="flex items-center gap-2">
            <span className="font-semibold">2.</span>
            {t("install.step2")}
            <span className="inline-flex items-center gap-1 font-medium">
              <SquarePlusIcon className="size-5" aria-hidden />
              {t("install.addToHome")}
            </span>
          </li>
          <li className="flex items-center gap-2">
            <span className="font-semibold">3.</span>
            {t("install.step3Before")}{" "}
            <span className="font-medium">{t("install.add")}</span>.
          </li>
        </ol>
        <DialogFooter>
          <DialogClose render={<Button />}>{t("common.ok")}</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
