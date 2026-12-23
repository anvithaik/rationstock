"use client";

import { ExternalLinkIcon, ImageIcon } from "lucide-react";

import { useT } from "@/components/i18n/language-provider";
import type { TKey } from "@/lib/i18n/translate";
import { formatTime12h } from "@/lib/utils/time";
import { WEEK_DAYS } from "@/lib/validations/shop";
import type { Database } from "@/types/database";

type Shop = Database["public"]["Tables"]["shops"]["Row"];

/**
 * Read-only summary of what the owner submitted. A client component so the
 * admin pages (fixed English provider) stay English.
 */
export function ShopDetails({ shop }: { shop: Shop }) {
  const t = useT();
  const lunch =
    shop.lunch_break_start && shop.lunch_break_end
      ? `${formatTime12h(shop.lunch_break_start)} – ${formatTime12h(shop.lunch_break_end)}`
      : t("owner.shopStatus.noLunch");
  const weeklyOff =
    shop.weekly_off.length > 0
      ? WEEK_DAYS.filter((d) => shop.weekly_off.includes(d.value))
          .map((d) => t(`daysShort.${d.value}` as TKey))
          .join(", ")
      : t("owner.shopStatus.none");
  const address = [shop.address, shop.place, shop.taluk, shop.district]
    .filter(Boolean)
    .join(", ");

  const rows: [TKey, string][] = [
    ["owner.shopStatus.ard", shop.ard_number],
    ["owner.shopStatus.owner", shop.owner_name],
    ["owner.shopStatus.mobile", shop.mobile],
    ...(shop.phone
      ? [["owner.shopStatus.landline", shop.phone] as [TKey, string]]
      : []),
    [
      "owner.shopStatus.address",
      shop.pincode ? `${address} – ${shop.pincode}` : address,
    ],
    [
      "owner.shopStatus.timings",
      `${formatTime12h(shop.opening_time)} – ${formatTime12h(shop.closing_time)}`,
    ],
    ["owner.shopStatus.lunch", lunch],
    ["owner.shopStatus.weeklyOff", weeklyOff],
  ];

  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-4">
      <div className="flex items-center gap-3">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
          {shop.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- public Storage URL
            <img
              src={shop.photo_url}
              alt={t("owner.shopStatus.photoOf", { name: shop.shop_name })}
              className="size-full object-cover"
            />
          ) : (
            <ImageIcon className="size-6 text-muted-foreground" aria-hidden />
          )}
        </div>
        <h2 className="text-lg font-semibold">{shop.shop_name}</h2>
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{t(label)}</dt>
            <dd className="font-medium break-words">{value}</dd>
          </div>
        ))}
      </dl>

      <a
        href={`https://www.google.com/maps?q=${shop.lat},${shop.lng}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {t("owner.shopStatus.viewMap")}
        <ExternalLinkIcon className="size-4" aria-hidden />
      </a>
    </section>
  );
}
