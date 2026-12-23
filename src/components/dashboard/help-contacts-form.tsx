"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { BookOpenIcon, Loader2Icon, PhoneIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { saveHelpContacts } from "@/actions/help";
import { useT } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  HELP_OFFICERS,
  TOLL_FREE_NUMBER,
  helpContactsSchema,
  type HelpContactsInput,
} from "@/lib/validations/help";

/**
 * The owner's "Complaints & help" board: officers' phone numbers and the
 * complaint book switch. Customers see them on Home with tap-to-call.
 */
export function HelpContactsForm({
  defaultValues,
}: {
  defaultValues: HelpContactsInput;
}) {
  const t = useT();
  const router = useRouter();
  const form = useForm<HelpContactsInput>({
    resolver: zodResolver(helpContactsSchema),
    defaultValues,
  });
  const { errors, isSubmitting, isDirty } = form.formState;

  async function onSubmit(values: HelpContactsInput) {
    const result = await saveHelpContacts(values);
    if (!result.ok) {
      const field = HELP_OFFICERS.find((o) => o.key === result.field)?.key;
      if (field) form.setError(field, { message: result.message });
      else toast.error(result.message);
      return;
    }
    toast.success(t("owner.helpForm.saved"));
    // The saved values become the new "unchanged" state.
    form.reset(values);
    router.refresh();
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      className="flex max-w-xl flex-col gap-5"
    >
      <section className="flex flex-col gap-4 rounded-xl border bg-card p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <PhoneIcon className="size-4 text-primary" aria-hidden />
          {t("owner.helpForm.phones")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("owner.helpForm.phonesBody", { number: TOLL_FREE_NUMBER })}
        </p>
        {HELP_OFFICERS.map((officer) => {
          const error = errors[officer.key];
          const id = `help-${officer.key}`;
          return (
            <Field key={officer.key} data-invalid={!!error}>
              <FieldLabel htmlFor={id}>
                {t.lang === "ml" ? officer.labelMl : officer.labelEn}
                <span className="font-normal text-muted-foreground">
                  ({t.lang === "ml" ? officer.labelEn : officer.labelMl})
                </span>
              </FieldLabel>
              <Input
                id={id}
                type="tel"
                inputMode="tel"
                placeholder={t("owner.helpForm.phonePlaceholder")}
                maxLength={15}
                aria-invalid={!!error}
                {...form.register(officer.key)}
              />
              <FieldError errors={[error]} />
            </Field>
          );
        })}
      </section>

      <section className="flex flex-col gap-3 rounded-xl border bg-card p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <BookOpenIcon className="size-4 text-primary" aria-hidden />
          {t("owner.helpForm.book")}
        </h2>
        <Controller
          control={form.control}
          name="complaintBookAvailable"
          render={({ field }) => (
            <Field orientation="horizontal">
              <Switch
                id="complaintBookAvailable"
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked)}
              />
              <FieldLabel
                htmlFor="complaintBookAvailable"
                className="font-normal"
              >
                {t("owner.helpForm.bookAvailable")}
              </FieldLabel>
            </Field>
          )}
        />
        <FieldDescription>{t("owner.helpForm.bookHelp")}</FieldDescription>
      </section>

      <Button
        type="submit"
        className="self-start"
        disabled={isSubmitting || !isDirty}
      >
        {isSubmitting && <Loader2Icon className="animate-spin" aria-hidden />}
        {t("common.save")}
      </Button>
    </form>
  );
}
