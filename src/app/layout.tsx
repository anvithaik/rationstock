import type { Metadata, Viewport } from "next";
import { Noto_Sans, Noto_Sans_Malayalam } from "next/font/google";
import { SerwistProvider } from "@serwist/next/react";

import { BackCacheGuard } from "@/components/shared/back-cache-guard";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

import "./globals.css";

// Fonts are downloaded at build time and served from our own domain (no
// request to Google at runtime). Noto Sans Malayalam renders Malayalam well.
const notoSans = Noto_Sans({
  variable: "--font-noto-sans",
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
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#15803d",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${notoSans.variable} ${notoSansMalayalam.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {/*
          Registers the service worker (public/sw.js) that receives push
          notifications. Off in `next dev` (sw.js is made by `npm run build`),
          unless NEXT_PUBLIC_ENABLE_SW_IN_DEV=true — then run
          `npx serwist build serwist.config.mjs` once first.
          Page caching (cacheOnNavigation / reloadOnOnline) waits for Phase 9.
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
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster richColors position="top-center" />
          <BackCacheGuard />
        </SerwistProvider>
      </body>
    </html>
  );
}
