"use client";

import { GiftIcon, Loader2Icon, XIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { saveSpecialNote } from "@/actions/stock";
import { useT } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SPECIAL_NOTE_MAX } from "@/lib/validations/stock";

/**
 * Board row "സ്പെഷ്യൽ വിതരണം": the owner writes what it is this month
 * ("Onam kit"); customers see "Special distribution · Onam kit".
 *
 * The box is for typing the NEXT note and empties after Save; the note
 * customers see now is shown separately below as a chip with ✕ (user's
 * choice, 2026-12-12). The board has one row, so there is one note at a
 * time: saving a new one replaces it. It stays until replaced or removed.
 */
export function SpecialNoteForm({ initialNote }: { initialNote: string }) {
  const t = useT();
  const router = useRouter();
  const id = useId();
  const [draft, setDraft] = useState("");
  const [pending, startTransition] = useTransition();
  const current = initialNote.trim();

  function submit(value: string) {
    startTransition(async () => {
      const result = await saveSpecialNote(value);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setDraft("");
      toast.success(
        value.trim()
          ? t("owner.helpForm.noteSaved")
          : t("owner.helpForm.noteRemoved"),
      );
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit(draft);
      }}
      className="flex flex-col gap-2 rounded-xl border bg-card p-3"
    >
      <label htmlFor={id} className="flex items-center gap-2 font-medium">
        <GiftIcon className="size-4 text-primary" aria-hidden />
        {t("owner.helpForm.special")}
      </label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={SPECIAL_NOTE_MAX}
          placeholder={t("owner.helpForm.specialPlaceholder")}
          aria-describedby={`${id}-help`}
          disabled={pending}
        />
        <Button type="submit" disabled={pending || !draft.trim()}>
          {pending && <Loader2Icon className="animate-spin" aria-hidden />}
          {t("common.save")}
        </Button>
      </div>

      <div id={`${id}-help`} className="flex flex-col gap-1" aria-live="polite">
        {current ? (
          <>
            <span className="text-xs text-muted-foreground">
              {t("owner.helpForm.nowShowing")}
            </span>
            <span className="inline-flex w-fit items-center gap-1 rounded-full border border-stock-available/40 bg-stock-available/10 py-0.5 pr-1 pl-3 text-sm font-medium">
              {current}
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => submit("")}
                disabled={pending}
                aria-label={t("owner.helpForm.removeNote", { note: current })}
                className="rounded-full"
              >
                <XIcon aria-hidden />
              </Button>
            </span>
            <span className="text-xs text-muted-foreground">
              {t("owner.helpForm.replaces")}
            </span>
          </>
        ) : (
          <span className="text-xs text-muted-foreground">
            {t("owner.helpForm.noSpecial")}
          </span>
        )}
      </div>
    </form>
  );
}
