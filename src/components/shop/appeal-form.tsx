"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, SendIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { submitAppeal } from "@/actions/appeals";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { appealSchema, type AppealInput } from "@/lib/validations/appeal";

/** Suspended owner: "Request a review" -> shop_appeals (one open at a time). */
export function AppealForm() {
  const router = useRouter();
  const form = useForm<AppealInput>({
    resolver: zodResolver(appealSchema),
    defaultValues: { message: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: AppealInput) {
    const result = await submitAppeal(values);
    if (!result.ok) {
      form.setError("message", { message: result.message });
      return;
    }
    toast.success("Request sent. The Super Admin will check it.");
    form.reset({ message: "" });
    router.refresh();
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      className="flex flex-col gap-3 rounded-xl border bg-card p-4"
    >
      <Field data-invalid={!!errors.message}>
        <FieldLabel htmlFor="appeal-message" className="text-lg font-semibold">
          Request a review
        </FieldLabel>
        <FieldDescription>
          Tell the Super Admin what you have fixed, or why the suspension should
          be removed.
        </FieldDescription>
        <Textarea
          id="appeal-message"
          rows={4}
          maxLength={1000}
          placeholder="e.g. I now update the stock every morning. Please check again."
          aria-invalid={!!errors.message}
          {...form.register("message")}
        />
        <FieldError errors={[errors.message]} />
      </Field>
      <Button type="submit" className="w-fit" disabled={isSubmitting}>
        {isSubmitting ? (
          <Loader2Icon className="animate-spin" aria-hidden />
        ) : (
          <SendIcon aria-hidden />
        )}
        Send request
      </Button>
    </form>
  );
}
