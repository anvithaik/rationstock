"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, MegaphoneIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { createAnnouncement } from "@/actions/announcements";
import { useT } from "@/components/i18n/language-provider";
import { NativeSelect } from "@/components/shared/native-select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cardColour, CARD_TYPES, type CardType } from "@/lib/constants";
import {
  ANNOUNCEMENT_TYPE_LABELS,
  ANNOUNCEMENT_TYPES,
  announcementSchema,
  type AnnouncementInput,
} from "@/lib/validations/announcement";

const EMPTY: AnnouncementInput = {
  title: "",
  body: "",
  type: "general",
  cardTypes: [],
  sendPush: true,
};

/**
 * "New announcement" on /dashboard/notifications. The owner writes it, so
 * it goes to everyone exactly as written (only auto texts are translated).
 */
export function AnnouncementForm() {
  const t = useT();
  const router = useRouter();
  const form = useForm<AnnouncementInput>({
    resolver: zodResolver(announcementSchema),
    defaultValues: EMPTY,
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: AnnouncementInput) {
    const result = await createAnnouncement(values);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success(
      values.sendPush
        ? t("owner.announce.posted")
        : t("owner.announce.postedList"),
    );
    form.reset(EMPTY);
    router.refresh();
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      className="flex flex-col gap-4 rounded-xl border bg-card p-4"
    >
      <h2 className="text-lg font-semibold">{t("owner.announce.newTitle")}</h2>

      <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
        <Field data-invalid={!!errors.title}>
          <FieldLabel htmlFor="announcement-title">
            {t("owner.announce.title")}
          </FieldLabel>
          <Input
            id="announcement-title"
            placeholder={t("owner.announce.titlePlaceholder")}
            maxLength={120}
            aria-invalid={!!errors.title}
            {...form.register("title")}
          />
          <FieldError errors={[errors.title]} />
        </Field>
        <Field>
          <FieldLabel htmlFor="announcement-type">
            {t("owner.announce.type")}
          </FieldLabel>
          <NativeSelect id="announcement-type" {...form.register("type")}>
            {ANNOUNCEMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(ANNOUNCEMENT_TYPE_LABELS[type])}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <Field data-invalid={!!errors.body}>
        <FieldLabel htmlFor="announcement-body">
          {t("owner.announce.message")}
        </FieldLabel>
        <Textarea
          id="announcement-body"
          rows={4}
          maxLength={1000}
          placeholder={t("owner.announce.messagePlaceholder")}
          aria-invalid={!!errors.body}
          {...form.register("body")}
        />
        <FieldError errors={[errors.body]} />
      </Field>

      <Controller
        control={form.control}
        name="cardTypes"
        render={({ field }) => {
          const chosen = new Set<CardType>(field.value);
          const toggle = (card: CardType, on: boolean) => {
            const next = new Set(chosen);
            if (on) next.add(card);
            else next.delete(card);
            // Keep the usual card order.
            field.onChange(CARD_TYPES.filter((c) => next.has(c)));
          };
          return (
            <FieldSet>
              <FieldLegend variant="label">
                {t("owner.announce.who")}
              </FieldLegend>
              <FieldDescription>
                {chosen.size === 0
                  ? t("owner.announce.allHolders")
                  : t("owner.announce.onlyHolders", {
                      cards: [...chosen].join(", "),
                    })}
              </FieldDescription>
              <div className="flex flex-wrap gap-x-5 gap-y-3">
                {CARD_TYPES.map((card) => (
                  <Field key={card} orientation="horizontal" className="w-auto">
                    <Checkbox
                      id={`announcement-card-${card}`}
                      checked={chosen.has(card)}
                      onCheckedChange={(on) => toggle(card, on === true)}
                    />
                    <FieldLabel
                      htmlFor={`announcement-card-${card}`}
                      className="font-normal"
                    >
                      {card}{" "}
                      <span className="text-muted-foreground">
                        ({cardColour(card, t.lang)})
                      </span>
                    </FieldLabel>
                  </Field>
                ))}
              </div>
            </FieldSet>
          );
        }}
      />

      <Controller
        control={form.control}
        name="sendPush"
        render={({ field }) => (
          <Field orientation="horizontal">
            <Checkbox
              id="announcement-push"
              checked={field.value}
              onCheckedChange={(on) => field.onChange(on === true)}
            />
            <FieldLabel htmlFor="announcement-push" className="font-normal">
              {t("owner.announce.alsoPush")}
            </FieldLabel>
          </Field>
        )}
      />

      <Button type="submit" disabled={isSubmitting} className="self-start">
        {isSubmitting ? (
          <Loader2Icon className="animate-spin" aria-hidden />
        ) : (
          <MegaphoneIcon aria-hidden />
        )}
        {t("owner.announce.post")}
      </Button>
    </form>
  );
}
