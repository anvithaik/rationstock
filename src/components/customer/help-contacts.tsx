import { BookOpenCheckIcon, PhoneIcon } from "lucide-react";

import { ComplaintDialog } from "@/components/customer/complaint-dialog";
import { buttonVariants } from "@/components/ui/button";
import {
  helpLines,
  telHref,
  type HelpContactsRow,
} from "@/lib/validations/help";

/**
 * Home "Complaints & help": toll free 1967 plus the officers the shop
 * owner filled in, each with a tap-to-call button, and the complaint
 * book line when the owner has switched it on, and "Write a complaint"
 * (the app's complaint book).
 */
export function HelpContacts({
  shop,
  language,
}: {
  shop: HelpContactsRow & { shop_name: string };
  language: "en" | "ml";
}) {
  const lines = helpLines(shop);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Complaints &amp; help</h2>
      <ul className="divide-y rounded-xl border bg-card">
        {lines.map((line) => (
          <li
            key={line.labelEn}
            className="flex items-center justify-between gap-3 p-3"
          >
            <span className="min-w-0">
              <span className="block font-medium">
                {language === "ml" ? line.labelMl : line.labelEn}
              </span>
              <span className="text-sm text-muted-foreground tabular-nums">
                {line.phone}
              </span>
            </span>
            <a
              href={telHref(line.phone)}
              className={buttonVariants({ variant: "outline" })}
              aria-label={`Call ${line.labelEn}, ${line.phone}`}
            >
              <PhoneIcon aria-hidden />
              Call
            </a>
          </li>
        ))}
        {shop.complaint_book_available && (
          <li className="flex items-center gap-2 p-3 text-sm">
            <BookOpenCheckIcon
              className="size-4 shrink-0 text-stock-available"
              aria-hidden
            />
            {language === "ml"
              ? "പരാതി പുസ്തകം കടയിൽ ലഭ്യമാണ്"
              : "Complaint book is available at the shop"}
          </li>
        )}
      </ul>
      <ComplaintDialog shopName={shop.shop_name} />
    </section>
  );
}
