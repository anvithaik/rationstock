import type { Metadata, Viewport } from "next";
import { Noto_Sans_Malayalam, Plus_Jakarta_Sans } from "next/font/google";
import { SerwistProvider } from "@serwist/next/react";
import { Suspense } from "react";

import { LanguageBoundary } from "@/components/i18n/language-boundary";
import { BackCacheGuard } from "@/components/shared/back-cache-guard";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

import "./globals.css";

// Fonts are downloaded at build time and served from our own domain (no
// request to Google at runtime). Plus Jakarta Sans for English and numbers
// (airy redesign, 2026-12-23); Noto Sans Malayalam renders Malayalam well.
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const notoSansMalayalam = Noto_Sans_Malayalam({
  variable: "--font-noto-malayalam",
  subsets: ["malayalam"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "RationStock — Know before you go",
    template: "%s · RationStock",
  },
  description:
    "Check whether your Kerala ration shop is open and which stock has arrived for your card type.",
  applicationName: "RationStock",
  // Phase 9: installable app. The manifest itself is src/app/manifest.ts.
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: "/icons/apple-touch-icon.png", // iPhone home-screen icon
  },
  appleWebApp: { title: "RationStock", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffdbe1", // matches the light rose top of the airy design
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${notoSansMalayalam.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {/*
          Registers the service worker (public/sw.js): push notifications
          (Phase 8) + offline page (Phase 9). Off in `next dev` (sw.js is
          made by `npm run build`), unless NEXT_PUBLIC_ENABLE_SW_IN_DEV=true —
          then run `npx serwist build serwist.config.mjs` once first.
          cacheOnNavigation stays OFF: pages are never served from cache.
          reloadOnOnline stays OFF: coming back online must not reload a
          page and wipe what someone was typing (the OfflineBand just hides).
        */}
        <SerwistProvider
          swUrl="/sw.js"
          disable={
            process.env.NODE_ENV === "development" &&
            process.env.NEXT_PUBLIC_ENABLE_SW_IN_DEV !== "true"
          }
          cacheOnNavigation={false}
          reloadOnOnline={false}
        >
          <TooltipProvider>
            {/*
              Phase 11: the language comes from a cookie (request data), so
              everything below waits for it inside this one boundary. The
              cookie is read instantly, so the fallback is just a blank
              page for a moment (decision "വഴി 1", 2026-12-19).
            */}
            <Suspense fallback={<div className="flex-1" />}>
              <LanguageBoundary>{children}</LanguageBoundary>
            </Suspense>
          </TooltipProvider>
          <Toaster richColors position="top-center" />
          <BackCacheGuard />
        </SerwistProvider>
      </body>
    </html>
  );
}
