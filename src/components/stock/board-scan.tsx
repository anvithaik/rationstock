"use client";

import {
  CameraIcon,
  ImageIcon,
  Loader2Icon,
  RotateCcwIcon,
  ScanTextIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { saveBoardScan } from "@/actions/board";
import { useAskToNotify } from "@/components/dashboard/notify-arrivals";
import { useT } from "@/components/i18n/language-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  cardInfoPreview,
  effectiveCardInfo,
  stockPreview,
  type BoardReading,
  type CardInfoEntryLike,
  type CardInfoPreviewRow,
  type CurrentCell,
  type StockPreviewRow,
} from "@/lib/board/scan";
import { CARD_TYPE_INFO, type CardType } from "@/lib/constants";
import { OFFLINE_SAVE_MESSAGE, isOffline } from "@/lib/offline/network";
import { cn } from "@/lib/utils";
import { compressImage } from "@/lib/utils/image";
import {
  parseQuantity,
  tidyQuantityText,
  STOCK_STATUS_LABELS,
  type StockRowInput,
  type StockStatus,
} from "@/lib/validations/stock";

type ScanItem = {
  id: string;
  name_en: string;
  name_ml: string;
  default_unit: string;
};

type StockEdit = StockPreviewRow & { checked: boolean; text: string };
type InfoEdit = CardInfoPreviewRow & { checked: boolean };

type Phase =
  | { name: "pick" }
  | { name: "reading" }
  | { name: "preview"; logId: string | null };

/** Bigger than shop photos (1200 px): small board writing must stay readable. */
const SCAN_MAX_WIDTH = 1600;
const SCAN_TARGET_BYTES = 700 * 1024;

function CardDot({ card }: { card: CardType }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
      <span
        className={cn("size-2.5 rounded-full", CARD_TYPE_INFO[card].badgeClass)}
        aria-hidden
      />
      {card}
    </span>
  );
}

/** Status for an edited number: 0 = out of stock; same number keeps "low". */
function statusFor(row: StockPreviewRow, quantity: number): StockStatus {
  if (quantity === 0) return "out_of_stock";
  if (quantity === row.quantity) return row.status;
  return "available";
}

/**
 * Board photo scan (board Step 4): photo -> Gemini reads the stock table
 * and the card-info table -> preview of ONLY what changes, each with a
 * tick and an editable value (decision) -> Confirm & Save.
 */
export function BoardScan({
  items,
  cells,
  shopCardInfo,
  defaultCardInfo,
  initialAiLeft,
}: {
  items: ScanItem[];
  cells: CurrentCell[];
  shopCardInfo: CardInfoEntryLike[];
  defaultCardInfo: CardInfoEntryLike[];
  initialAiLeft: number;
}) {
  const t = useT();
  const router = useRouter();
  const askToNotify = useAskToNotify();
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ name: "pick" });
  const [aiLeft, setAiLeft] = useState(initialAiLeft);
  const [stockRows, setStockRows] = useState<StockEdit[]>([]);
  const [infoRows, setInfoRows] = useState<InfoEdit[]>([]);
  const [saving, startSaving] = useTransition();

  const names = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  /** The item's name in the app's language. */
  const nameOf = (itemId: string) => {
    const item = names.get(itemId);
    if (!item) return t("owner.scan.anItem");
    return t.lang === "ml" ? item.name_ml : item.name_en;
  };
  const unitName = (unit: string) => t.maybe(`units.${unit}`);

  // Free the preview image's memory when it changes or the page closes.
  useEffect(() => {
    return () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    };
  }, [photoUrl]);

  async function choose(file: File | undefined) {
    if (!file) return;
    try {
      const { blob } = await compressImage(file, {
        maxWidth: SCAN_MAX_WIDTH,
        targetBytes: SCAN_TARGET_BYTES,
      });
      setPhoto(blob);
      setPhotoUrl(URL.createObjectURL(blob));
      setPhase({ name: "pick" });
    } catch (error) {
      toast.error(
        t.maybe(error instanceof Error ? error.message : "owner.scan.cantOpen"),
      );
    }
  }

  async function read() {
    if (!photo) return;
    if (isOffline()) {
      toast.error(t("owner.scan.needsNet"));
      return;
    }
    setPhase({ name: "reading" });
    const form = new FormData();
    form.append("photo", photo, "board");
    try {
      const response = await fetch("/api/board/scan", {
        method: "POST",
        body: form,
      });
      const body = (await response.json()) as {
        message?: string;
        aiLeft?: number;
        reading?: BoardReading;
        logId?: string | null;
      };
      if (typeof body.aiLeft === "number") setAiLeft(body.aiLeft);
      if (!response.ok || !body.reading) {
        toast.error(t.maybe(body.message ?? "owner.scan.cantRead"));
        setPhase({ name: "pick" });
        return;
      }
      const stock = stockPreview(body.reading.stock, cells, items);
      const info = cardInfoPreview(
        body.reading.cardInfo,
        effectiveCardInfo(shopCardInfo, defaultCardInfo),
        items,
      );
      setStockRows(
        stock.map((row) => ({
          ...row,
          checked: true,
          text: String(row.quantity),
        })),
      );
      setInfoRows(info.map((row) => ({ ...row, checked: true })));
      setPhase({ name: "preview", logId: body.logId ?? null });
    } catch {
      toast.error(t("owner.scan.noConnection"));
      setPhase({ name: "pick" });
    }
  }

  function reset() {
    setPhoto(null);
    setPhotoUrl(null);
    setStockRows([]);
    setInfoRows([]);
    setPhase({ name: "pick" });
    for (const input of [cameraInput.current, galleryInput.current]) {
      if (input) input.value = "";
    }
  }

  function save() {
    if (phase.name !== "preview") return;
    const stock: StockRowInput[] = [];
    for (const row of stockRows.filter((r) => r.checked)) {
      const quantity = parseQuantity(row.text);
      if (quantity === null || quantity === "invalid") {
        toast.error(
          t("owner.scan.checkNumber", {
            item: nameOf(row.itemId),
            card: row.cardType,
          }),
        );
        return;
      }
      stock.push({
        itemId: row.itemId,
        cardType: row.cardType,
        quantity,
        unit: row.unit,
        status: statusFor(row, quantity),
        expectedDate: null,
      });
    }
    const cardInfo = infoRows
      .filter((r) => r.checked)
      .map((r) => ({
        cardType: r.cardType,
        itemId: r.itemId,
        quantityText: r.quantityText,
        priceText: r.priceText,
      }));
    if (stock.length + cardInfo.length === 0) {
      toast.error(t("owner.scan.tickOne"));
      return;
    }

    if (isOffline()) {
      toast.error(t(OFFLINE_SAVE_MESSAGE));
      return;
    }
    startSaving(async () => {
      const result = await saveBoardScan({
        stock,
        cardInfo,
        logId: phase.logId,
      });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(t("owner.scan.saved"));
      reset();
      askToNotify(result.data.arrivals);
      router.refresh();
    });
  }

  // ------------------------------------------------------------ pick / read
  if (phase.name !== "preview") {
    const reading = phase.name === "reading";
    return (
      <div className="flex max-w-xl flex-col gap-4">
        <ol className="list-inside list-decimal text-sm text-muted-foreground">
          <li>{t("owner.scan.step1")}</li>
          <li>{t("owner.scan.step2")}</li>
          <li>{t("owner.scan.step3")}</li>
        </ol>
        <p className="text-sm">{t("owner.scan.legend")}</p>

        {/* Two inputs (user's report, 2026-12-12: one plain input opened
            only the gallery on their phone). capture="environment" opens
            the BACK camera directly; the other one opens the gallery. */}
        <input
          ref={cameraInput}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            void choose(e.target.files?.[0]);
            e.target.value = ""; // picking the same photo again still works
          }}
        />
        <input
          ref={galleryInput}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            void choose(e.target.files?.[0]);
            e.target.value = ""; // picking the same photo again still works
          }}
        />

        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview (blob URL)
          <img
            src={photoUrl}
            alt={t("owner.scan.photoAlt")}
            className="max-h-80 w-full rounded-xl border object-contain"
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => cameraInput.current?.click()}
              className="flex h-36 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/50 font-medium text-primary"
            >
              <CameraIcon className="size-8" aria-hidden />
              {t("owner.scan.takePhoto")}
            </button>
            <button
              type="button"
              onClick={() => galleryInput.current?.click()}
              className="flex h-36 flex-col items-center justify-center gap-2 rounded-xl border border-dashed text-muted-foreground"
            >
              <ImageIcon className="size-8" aria-hidden />
              {t("owner.scan.gallery")}
            </button>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {photoUrl && (
            <>
              <Button
                variant="outline"
                onClick={() => cameraInput.current?.click()}
                disabled={reading}
              >
                <CameraIcon aria-hidden />
                {t("owner.scan.retake")}
              </Button>
              <Button
                variant="outline"
                onClick={() => galleryInput.current?.click()}
                disabled={reading}
              >
                <ImageIcon aria-hidden />
                {t("owner.scan.galleryShort")}
              </Button>
            </>
          )}
          <Button onClick={read} disabled={!photo || reading || aiLeft <= 0}>
            {reading ? (
              <Loader2Icon className="animate-spin" aria-hidden />
            ) : (
              <ScanTextIcon aria-hidden />
            )}
            {reading ? t("owner.scan.reading") : t("owner.scan.read")}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {aiLeft > 0
            ? t("owner.scan.aiLeft", { n: aiLeft })
            : t("owner.scan.aiUsedUp")}
        </p>
      </div>
    );
  }

  // ------------------------------------------------------------ preview
  const nothing = stockRows.length === 0 && infoRows.length === 0;
  const ticked =
    stockRows.filter((r) => r.checked).length +
    infoRows.filter((r) => r.checked).length;

  return (
    <div className="flex flex-col gap-5">
      {nothing ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
          {t("owner.scan.nothingNew")}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t("owner.scan.onlyChanges")}
        </p>
      )}

      {stockRows.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">
            {t("owner.scan.stock", { n: stockRows.length })}
          </h2>
          <ul className="divide-y rounded-xl border bg-card">
            {stockRows.map((row, index) => {
              const name = nameOf(row.itemId);
              const vars = { item: name, card: row.cardType };
              const quantity = parseQuantity(row.text);
              const status =
                typeof quantity === "number"
                  ? statusFor(row, quantity)
                  : row.status;
              const id = `scan-stock-${row.key}`;
              return (
                <li
                  key={row.key}
                  className={cn(
                    "flex items-center gap-3 p-3",
                    !row.checked && "opacity-60",
                  )}
                >
                  <Checkbox
                    id={id}
                    checked={row.checked}
                    aria-label={t("owner.scan.saveRow", vars)}
                    onCheckedChange={(on) =>
                      setStockRows((rows) =>
                        rows.map((r, i) =>
                          i === index ? { ...r, checked: on === true } : r,
                        ),
                      )
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <label htmlFor={id} className="block font-medium">
                      {name}
                    </label>
                    <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <CardDot card={row.cardType} />
                      {t("owner.scan.now")}{" "}
                      {row.before
                        ? `${row.before.quantity ?? "–"} ${unitName(row.unit)} · ${t(STOCK_STATUS_LABELS[row.before.status])}`
                        : t("owner.scan.notSet")}
                    </span>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <div className="flex items-center gap-1">
                      <Input
                        inputMode="decimal"
                        className="w-24 text-right"
                        aria-label={t("owner.scan.newQty", vars)}
                        value={row.text}
                        disabled={!row.checked}
                        onChange={(e) =>
                          setStockRows((rows) =>
                            rows.map((r, i) =>
                              i === index
                                ? {
                                    ...r,
                                    text: tidyQuantityText(e.target.value),
                                  }
                                : r,
                            ),
                          )
                        }
                      />
                      <span className="text-sm">{unitName(row.unit)}</span>
                    </div>
                    <span
                      className={cn(
                        "text-xs",
                        quantity === "invalid" || quantity === null
                          ? "text-destructive"
                          : "text-muted-foreground",
                      )}
                    >
                      {quantity === "invalid" || quantity === null
                        ? t("owner.scan.enterNumber")
                        : t(STOCK_STATUS_LABELS[status])}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {infoRows.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">
            {t("owner.scan.cardInfo", { n: infoRows.length })}
          </h2>
          <ul className="divide-y rounded-xl border bg-card">
            {infoRows.map((row, index) => {
              const name = nameOf(row.itemId);
              const vars = { item: name, card: row.cardType };
              const id = `scan-info-${row.key}`;
              const update = (patch: Partial<InfoEdit>) =>
                setInfoRows((rows) =>
                  rows.map((r, i) => (i === index ? { ...r, ...patch } : r)),
                );
              return (
                <li
                  key={row.key}
                  className={cn(
                    "flex items-start gap-3 p-3",
                    !row.checked && "opacity-60",
                  )}
                >
                  <Checkbox
                    id={id}
                    className="mt-1"
                    checked={row.checked}
                    aria-label={t("owner.scan.saveInfo", vars)}
                    onCheckedChange={(on) => update({ checked: on === true })}
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div>
                      <label htmlFor={id} className="block font-medium">
                        {name}
                      </label>
                      <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <CardDot card={row.cardType} />
                        {t("owner.scan.now")}{" "}
                        {[row.before.quantityText, row.before.priceText]
                          .filter(Boolean)
                          .join(" · ") || t("owner.scan.nothing")}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        aria-label={t("owner.cardInfo.qtyAria", vars)}
                        placeholder={t("owner.cardInfo.thisMonth")}
                        value={row.quantityText}
                        disabled={!row.checked}
                        maxLength={100}
                        onChange={(e) =>
                          update({ quantityText: e.target.value })
                        }
                      />
                      <Input
                        aria-label={t("owner.cardInfo.rateAria", vars)}
                        placeholder={t("owner.cardInfo.rate")}
                        value={row.priceText}
                        disabled={!row.checked}
                        maxLength={50}
                        onChange={(e) => update({ priceText: e.target.value })}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {!nothing && (
          <Button onClick={save} disabled={saving || ticked === 0}>
            {saving && <Loader2Icon className="animate-spin" aria-hidden />}
            {t("owner.scan.confirm", { n: ticked })}
          </Button>
        )}
        <Button variant="outline" onClick={reset} disabled={saving}>
          <RotateCcwIcon aria-hidden />
          {t("owner.scan.another")}
        </Button>
        <Link
          href="/dashboard/stock"
          className={buttonVariants({ variant: "ghost" })}
        >
          {t("owner.scan.back")}
        </Link>
      </div>
    </div>
  );
}
