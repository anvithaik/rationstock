"use client";

import { LanguagesIcon, Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { setLanguage } from "@/actions/language";
import {
  notifyLanguageChange,
  useLang,
  useT,
} from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * "മലയാളം" / "English" switch. The button always shows the OTHER language
 * in that language, so someone who can't read the current one still finds it.
 */
export function LanguageToggle({
  tone = "default",
  wide = false,
}: {
  /** "onDark": white text, for the red header and sidebar. */
  tone?: "default" | "onDark";
  /** Full width with the word always shown (sidebar). */
  wide?: boolean;
}) {
  const lang = useLang();
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const next = lang === "en" ? "ml" : "en";

  function toggle() {
    startTransition(async () => {
      const result = await setLanguage(next);
      if (!result.ok) {
        toast.error(t("common.tryAgain"));
        return;
      }
      notifyLanguageChange(); // client parts switch now
      router.refresh(); // server parts follow
    });
  }

  return (
    <Button
      variant={tone === "onDark" ? "ghost" : "outline"}
      onClick={toggle}
      disabled={pending}
      title={t("language.switchTo")}
      className={cn(
        tone === "onDark" && "text-white hover:bg-white/15 hover:text-white",
        wide && "w-full justify-start",
      )}
    >
      {pending ? (
        <Loader2Icon className="animate-spin" aria-hidden />
      ) : (
        <LanguagesIcon aria-hidden />
      )}
      <span lang={next}>{next === "ml" ? "മലയാളം" : "English"}</span>
    </Button>
  );
}
