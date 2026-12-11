"use client";

import { Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/action-result";

/**
 * A button that opens a dialog asking for a reason, then runs a server
 * action — used for "Reject" (Phase 4), "Suspend" (reason required) and
 * "Reply & close" on shop appeals.
 */
export function ReasonDialog({
  triggerLabel,
  title,
  description,
  confirmLabel,
  successMessage,
  action,
  triggerVariant = "destructive",
  fieldLabel = "Reason",
  maxLength = 500,
}: {
  triggerLabel: string;
  title: string;
  description: string;
  confirmLabel: string;
  successMessage: string;
  action: (reason: string) => Promise<ActionResult>;
  triggerVariant?: "destructive" | "outline" | "default";
  fieldLabel?: string;
  maxLength?: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (reason.trim().length < 3) {
      setError(
        `Please write a ${fieldLabel.toLowerCase()} (at least 3 characters).`,
      );
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await action(reason.trim());
      if (!result.ok) {
        setError(result.message);
        return;
      }
      toast.success(successMessage);
      setOpen(false);
      setReason("");
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant={triggerVariant} />}>
        {triggerLabel}
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <Field data-invalid={error !== null}>
            <FieldLabel htmlFor="reason">{fieldLabel}</FieldLabel>
            <Textarea
              id="reason"
              rows={3}
              maxLength={maxLength}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              aria-invalid={error !== null}
              autoFocus
            />
            {error && <FieldError>{error}</FieldError>}
          </Field>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>
              Cancel
            </DialogClose>
            <Button
              type="submit"
              variant={
                triggerVariant === "destructive" ? "destructive" : "default"
              }
              disabled={pending}
            >
              {pending && <Loader2Icon className="animate-spin" aria-hidden />}
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
