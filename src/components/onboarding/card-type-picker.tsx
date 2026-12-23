"use client";

import { CheckCircle2Icon } from "lucide-react";

import { useT } from "@/components/i18n/language-provider";
import { CARD_TYPE_INFO, CARD_TYPES, type CardType } from "@/lib/constants";
import { cn } from "@/lib/utils";

/**
 * Four big coloured cards to choose the ration card type.
 * Real radio buttons underneath (visually hidden), so it works with the
 * keyboard and screen readers.
 */
export function CardTypePicker({
  value,
  onChange,
  invalid,
}: {
  value: CardType | undefined;
  onChange: (value: CardType) => void;
  invalid?: boolean;
}) {
  const t = useT();
  return (
    <div
      role="radiogroup"
      aria-label={t("card.typeAria")}
      aria-invalid={invalid}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2"
    >
      {CARD_TYPES.map((code) => {
        const info = CARD_TYPE_INFO[code];
        const selected = value === code;
        return (
          <label
            key={code}
            className={cn(
              "relative flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
              selected
                ? "border-primary bg-primary/5"
                : "border-border hover:bg-muted/50",
            )}
          >
            <input
              type="radio"
              name="cardType"
              value={code}
              checked={selected}
              onChange={() => onChange(code)}
              className="sr-only"
            />
            <span
              className={cn(
                "flex h-14 w-20 shrink-0 items-center justify-center rounded-lg text-lg font-bold",
                info.badgeClass,
              )}
              aria-hidden
            >
              {code}
            </span>
            <span className="flex flex-col">
              <span className="font-semibold">
                {t.lang === "ml"
                  ? `${info.colourMl} · ${info.colourEn}`
                  : `${info.colourEn} · ${info.colourMl}`}
              </span>
              <span className="text-sm text-muted-foreground">
                {info.name} ({info.commonName})
              </span>
            </span>
            {selected && (
              <CheckCircle2Icon
                className="absolute top-2 right-2 size-5 text-primary"
                aria-hidden
              />
            )}
          </label>
        );
      })}
    </div>
  );
}
