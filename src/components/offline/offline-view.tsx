"use client";

import { ChevronDownIcon, RefreshCwIcon, WifiOffIcon } from "lucide-react";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { useT } from "@/components/i18n/language-provider";
import { CardStockView } from "@/components/stock/card-stock-view";
import { Button } from "@/components/ui/button";
import { CARD_TYPES, CARD_TYPE_INFO } from "@/lib/constants";
import {
  SNAPSHOT_KEY,
  parseSnapshot,
  type OfflineSnapshot,
} from "@/lib/offline/snapshot";
import { cn } from "@/lib/utils";
import { formatDateTimeIST } from "@/lib/utils/time";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(SNAPSHOT_KEY);
  } catch {
    return null;
  }
}

/**
 * What the /offline page shows. The service worker opens this page whenever
 * a page can't load because there is no internet. It shows the last stock
 * the phone saw (see lib/offline/snapshot.ts) and reloads by itself when
 * the connection comes back.
 */
export function OfflineView() {
  const t = useT();
  // The server has no localStorage → null there; the phone reads its copy.
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const snapshot = useMemo(() => parseSnapshot(raw), [raw]);

  // Back online → load the page the person actually wanted.
  useEffect(() => {
    const reload = () => window.location.reload();
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, []);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <section className="flex flex-col items-center gap-3 text-center">
        <WifiOffIcon className="size-10 text-muted-foreground" aria-hidden />
        <h1 className="text-2xl font-bold">{t("offline.title")}</h1>
        {/* The other language too: this page may have been saved in either. */}
        {t.lang === "en" && (
          <p lang="ml" className="text-muted-foreground">
            ഇന്റർനെറ്റ് കണക്ഷൻ ഇല്ല
          </p>
        )}
        <p className="max-w-sm text-muted-foreground">{t("offline.body")}</p>
        <Button size="lg" onClick={() => window.location.reload()}>
          <RefreshCwIcon aria-hidden />
          {t("offline.tryAgain")}
        </Button>
      </section>

      {snapshot && <SavedStock snapshot={snapshot} />}
    </main>
  );
}

/** Rendered only in the browser (snapshot is null on the server). */
function SavedStock({ snapshot }: { snapshot: OfflineSnapshot }) {
  const t = useT();
  const [now] = useState(() => new Date());
  const card = CARD_TYPE_INFO[snapshot.myCard];
  const otherCards = CARD_TYPES.filter((c) => c !== snapshot.myCard);

  return (
    <section aria-labelledby="saved-stock" className="flex flex-col gap-3">
      <div className="rounded-xl border border-stock-low/50 bg-stock-low/10 p-3 text-sm">
        <p className="font-medium">{t("offline.lastSaved")}</p>
        <p className="text-muted-foreground">
          {t("offline.savedAt", { time: formatDateTimeIST(snapshot.savedAt) })}
        </p>
      </div>

      <h2 id="saved-stock" className="text-lg font-semibold">
        {snapshot.shopName}{" "}
        <span
          className={cn(
            "ml-1 rounded-full px-2 py-0.5 text-sm",
            card.badgeClass,
          )}
        >
          {card.code} · {t.lang === "ml" ? card.colourMl : card.colourEn}
        </span>
      </h2>

      <CardStockView
        items={snapshot.items}
        cells={snapshot.cells}
        now={now}
        cardTypes={[snapshot.myCard]}
        highlightCard
      />

      <details className="group rounded-xl border bg-card">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-medium">
          {t("card.otherTypes")}
          <ChevronDownIcon
            className="size-5 transition-transform group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <div className="px-4 pb-4">
          <CardStockView
            items={snapshot.items}
            cells={snapshot.cells}
            now={now}
            cardTypes={otherCards}
          />
        </div>
      </details>
    </section>
  );
}
