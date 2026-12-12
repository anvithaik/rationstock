"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, NotebookPenIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { sendComplaint } from "@/actions/customer";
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import {
  COMPLAINT_MAX,
  complaintSchema,
  type ComplaintInput,
} from "@/lib/validations/help";

/**
 * "Write a complaint" — the app's complaint book (decision, 2026-12-12).
 * The shop owner and the Super Admin can read it; the owner does not see
 * the customer's name. It can't be edited or deleted after sending.
 */
export function ComplaintDialog({ shopName }: { shopName: string }) {
  const [open, setOpen] = useState(false);
  const form = useForm<ComplaintInput>({
    resolver: zodResolver(complaintSchema),
    defaultValues: { message: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: ComplaintInput) {
    const result = await sendComplaint(values);
    if (!result.ok) {
      form.setError("message", { message: result.message });
      return;
    }
    toast.success("Complaint sent. Thank you.");
    setOpen(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isSubmitting) return;
        setOpen(next);
        if (next) form.reset({ message: "" });
      }}
    >
      <DialogTrigger
        render={<Button variant="outline" className="self-start" />}
      >
        <NotebookPenIcon aria-hidden />
        Write a complaint
      </DialogTrigger>
      <DialogContent>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="flex flex-col gap-4"
        >
          <DialogHeader>
            <DialogTitle>Complaint about {shopName}</DialogTitle>
            <DialogDescription>
              The shop owner and the RationStock admin can read it. The owner
              does not see your name. It can&apos;t be changed after sending.
            </DialogDescription>
          </DialogHeader>
          <Field data-invalid={!!errors.message}>
            <FieldLabel htmlFor="complaint-message">
              Your complaint (പരാതി)
            </FieldLabel>
            <Textarea
              id="complaint-message"
              rows={4}
              maxLength={COMPLAINT_MAX}
              placeholder="e.g. Kerosene was not given today though it showed available."
              aria-invalid={!!errors.message}
              {...form.register("message")}
            />
            <FieldDescription>
              For urgent problems, call toll free 1967.
            </FieldDescription>
            <FieldError errors={[errors.message]} />
          </Field>
          <DialogFooter>
            <DialogClose
              render={<Button variant="outline" disabled={isSubmitting} />}
            >
              Cancel
            </DialogClose>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && (
                <Loader2Icon className="animate-spin" aria-hidden />
              )}
              Send
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
