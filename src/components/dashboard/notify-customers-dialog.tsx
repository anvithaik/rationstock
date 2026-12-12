"use client";

import { BellRingIcon, Loader2Icon, PencilIcon, Undo2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/action-result";
import type { BilingualText, Lang } from "@/lib/push/messages";
import {
  customTextSchema,
  type CustomText,
} from "@/lib/validations/announcement";

export type NotifyPreview = {
  /** Who gets this one, e.g. "AAY and PHH card holders". */
  to: string;
  text: BilingualText;
};

/**
 * "Notify customers?" — shown after a stock save (new arrivals) and after
 * adding a holiday.
 *
 *  - By default the AUTO text is sent: each customer gets it in their own
 *    language (English or Malayalam), so both versions are previewed.
 *  - "Edit text" lets the owner write their own; that text goes to everyone
 *    exactly as written (decision).
 */
export function NotifyCustomersDialog({
  open,
  onOpenChange,
  heading,
  previews,
  editSeed,
  onSend,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  heading: string;
  previews: NotifyPreview[];
  /** Starting text when the owner presses "Edit text". */
  editSeed: BilingualText;
  /** custom = null → send the auto text. */
  onSend: (custom: CustomText | null) => Promise<ActionResult>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<CustomText>(editSeed.en);
  const [errors, setErrors] = useState<
    Partial<Record<"title" | "body", string>>
  >({});
  const [sending, setSending] = useState(false);

  function startEditing(lang: Lang) {
    setDraft(editSeed[lang]);
    setErrors({});
    setEditing(true);
  }

  function close(next: boolean) {
    if (sending) return;
    onOpenChange(next);
    if (!next) {
      setEditing(false);
      setErrors({});
    }
  }

  async function send() {
    let custom: CustomText | null = null;
    if (editing) {
      const parsed = customTextSchema.safeParse(draft);
      if (!parsed.success) {
        const found: typeof errors = {};
        for (const issue of parsed.error.issues) {
          const key = issue.path[0];
          if (key === "title" || key === "body") found[key] ??= issue.message;
        }
        setErrors(found);
        return;
      }
      custom = parsed.data;
    }
    setSending(true);
    const result = await onSend(custom);
    setSending(false);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success(
      "Sent. Customers with notifications on will get it in a moment.",
    );
    close(false);
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{heading}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Your text goes to everyone exactly as you write it."
              : "Each customer gets it in their own language. It also appears in their Notifications list."}
          </DialogDescription>
        </DialogHeader>

        {editing ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">Start from:</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => startEditing("en")}
              >
                English
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => startEditing("ml")}
              >
                മലയാളം
              </Button>
            </div>
            <Field data-invalid={!!errors.title}>
              <FieldLabel htmlFor="notify-title">Title</FieldLabel>
              <Input
                id="notify-title"
                value={draft.title}
                maxLength={120}
                aria-invalid={!!errors.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
              <FieldError>{errors.title}</FieldError>
            </Field>
            <Field data-invalid={!!errors.body}>
              <FieldLabel htmlFor="notify-body">Message</FieldLabel>
              <Textarea
                id="notify-body"
                rows={4}
                value={draft.body}
                maxLength={1000}
                aria-invalid={!!errors.body}
                onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              />
              <FieldError>{errors.body}</FieldError>
            </Field>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {previews.map((preview) => (
              <li key={preview.to} className="flex flex-col gap-2">
                {previews.length > 1 && (
                  <p className="text-sm font-medium">To: {preview.to}</p>
                )}
                {(["en", "ml"] as const).map((lang) => (
                  <div
                    key={lang}
                    lang={lang}
                    className="rounded-lg border bg-muted/40 p-3 text-sm"
                  >
                    <p className="font-semibold">{preview.text[lang].title}</p>
                    <p className="text-muted-foreground">
                      {preview.text[lang].body}
                    </p>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          {editing ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setEditing(false)}
              disabled={sending}
            >
              <Undo2Icon aria-hidden />
              Use auto text
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              onClick={() => startEditing("en")}
              disabled={sending}
            >
              <PencilIcon aria-hidden />
              Edit text
            </Button>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              onClick={() => close(false)}
              disabled={sending}
            >
              Not now
            </Button>
            <Button type="button" onClick={send} disabled={sending}>
              {sending ? (
                <Loader2Icon className="animate-spin" aria-hidden />
              ) : (
                <BellRingIcon aria-hidden />
              )}
              Send notification
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
