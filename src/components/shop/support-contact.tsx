import { MailIcon, MessageCircleIcon, PhoneIcon } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";
import { getSupportContact } from "@/lib/support";

/**
 * Call / WhatsApp / Email buttons for the Super Admin. WhatsApp and email
 * start with a ready message naming the shop, so the admin knows who it is.
 * Shows nothing if no contact detail is set in the env vars.
 * The ready message stays in English: it is read by the (English) admin.
 */
export async function SupportContact({
  shopName,
  ardNumber,
  situation,
}: {
  shopName: string;
  ardNumber: string;
  /** e.g. "My shop is suspended." */
  situation: string;
}) {
  const contact = getSupportContact();
  if (!contact.phone && !contact.email) return null;
  const t = await getT();

  const text = `Hello RationStock admin, I am the owner of ${shopName} (ARD ${ardNumber}). ${situation}`;
  const outline = buttonVariants({ variant: "outline", size: "lg" });

  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <h2 className="text-lg font-semibold">
        {t("owner.shopStatus.contactTitle")}
      </h2>
      <div className="flex flex-wrap gap-2">
        {contact.phone && (
          <a href={`tel:${contact.phone}`} className={outline}>
            <PhoneIcon aria-hidden />
            {t("common.call")}
          </a>
        )}
        {contact.whatsapp && (
          <a
            href={`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={outline}
          >
            <MessageCircleIcon aria-hidden />
            WhatsApp
          </a>
        )}
        {contact.email && (
          <a
            href={`mailto:${contact.email}?subject=${encodeURIComponent(`${shopName} (ARD ${ardNumber})`)}&body=${encodeURIComponent(text)}`}
            className={outline}
          >
            <MailIcon aria-hidden />
            {t("owner.shopStatus.email")}
          </a>
        )}
      </div>
    </section>
  );
}
