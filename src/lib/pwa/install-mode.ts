/**
 * Should the header show an "Install" button, and which kind? (Phase 9)
 * PURE function, so it is unit tested (tests/install-mode.test.ts).
 *
 *  - "hidden" → already running as an installed app, just installed, or this
 *               browser can't install (e.g. Firefox on a laptop).
 *  - "prompt" → Android Chrome / Edge: the browser gave us its install
 *               popup ("beforeinstallprompt"), so the button opens it.
 *  - "ios"    → iPhone/iPad: Safari has no install popup, so the button
 *               shows the steps: Share → "Add to Home Screen".
 */
export type InstallMode = "hidden" | "prompt" | "ios";

export function installMode(env: {
  /** Opened from the home-screen icon (display-mode: standalone). */
  standalone: boolean;
  /** The "appinstalled" event fired in this visit. */
  installed: boolean;
  /** We are holding the browser's install popup. */
  canPrompt: boolean;
  ios: boolean;
}): InstallMode {
  if (env.standalone || env.installed) return "hidden";
  if (env.canPrompt) return "prompt";
  if (env.ios) return "ios";
  return "hidden";
}

/**
 * iPhone/iPod/iPad. New iPads say "Macintosh" in the user agent, but a Mac
 * has no touch screen, so "MacIntel + touch" means iPad.
 */
export function isIosDevice(
  userAgent: string,
  platform: string,
  maxTouchPoints: number,
): boolean {
  if (/iPad|iPhone|iPod/.test(userAgent)) return true;
  return platform === "MacIntel" && maxTouchPoints > 1;
}
