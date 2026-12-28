"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, PencilIcon, StarIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { saveReview } from "@/actions/customer";
import { useT } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { reviewSchema, type ReviewInput } from "@/lib/validations/customer";

const STARS = [1, 2, 3, 4, 5] as const;

type SavedReview = {
  rating: number;
  comment: string | null;
  is_hidden: boolean;
};

/**
 * "Rate this shop": one review per customer, editable (spec 7.1).
 * Once saved, the review shows as a card; "Edit" opens the form again.
 */
export function ReviewForm({ existing }: { existing: SavedReview | null }) {
  const t = useT();
  const router = useRouter();
  // Kept here too, so the card appears at once (before the page refreshes).
  const [saved, setSaved] = useState<SavedReview | null>(existing);
  const [editing, setEditing] = useState(existing === null);
  const form = useForm<ReviewInput>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      rating: existing?.rating ?? 0,
      comment: existing?.comment ?? "",
    },
  });
  const { errors, isSubmitting, isDirty } = form.formState;

  async function onSubmit(values: ReviewInput) {
    const result = await saveReview(values);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success(saved ? t("review.updated") : t("review.thanks"));
    form.reset(values);
    setSaved({
      rating: values.rating,
      comment: values.comment?.trim() || null,
      is_hidden: saved?.is_hidden ?? false,
    });
    setEditing(false);
    router.refresh();
  }

  if (saved && !editing) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium">{t("review.yours")}</p>
        <div
          className="flex gap-0.5"
          role="img"
          aria-label={t("review.outOf5", { n: saved.rating })}
        >
          {STARS.map((star) => (
            <StarIcon
              key={star}
              className={cn(
                "size-6",
                star <= saved.rating
                  ? "fill-amber-400 text-amber-500"
                  : "text-muted-foreground",
              )}
              aria-hidden
            />
          ))}
        </div>
        <p
          className={cn(
            "rounded-xl bg-muted px-3 py-2 text-sm break-words whitespace-pre-line",
            !saved.comment && "text-muted-foreground",
          )}
        >
          {saved.comment ?? t("review.noComment")}
        </p>
        {saved.is_hidden && (
          <p className="text-sm text-muted-foreground">
            {t("review.hiddenNote")}
          </p>
        )}
        <Button
          variant="outline"
          className="w-fit"
          onClick={() => setEditing(true)}
        >
          <PencilIcon aria-hidden />
          {t("review.edit")}
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      className="flex flex-col gap-4"
    >
      <Controller
        control={form.control}
        name="rating"
        render={({ field }) => (
          <FieldSet data-invalid={!!errors.rating}>
            <FieldLegend variant="label">{t("review.yourRating")}</FieldLegend>
            <div
              className="flex gap-1"
              role="radiogroup"
              aria-label={t("review.rating")}
            >
              {STARS.map((star) => {
                const filled = star <= field.value;
                return (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={field.value === star}
                    aria-label={t(
                      star === 1 ? "review.starOne" : "review.starOther",
                      { n: star },
                    )}
                    onClick={() => field.onChange(star)}
                    className="flex size-11 items-center justify-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <StarIcon
                      className={cn(
                        "size-8",
                        filled
                          ? "fill-amber-400 text-amber-500"
                          : "text-muted-foreground",
                      )}
                      aria-hidden
                    />
                  </button>
                );
              })}
            </div>
            <FieldError errors={[errors.rating]} />
          </FieldSet>
        )}
      />
      <Field data-invalid={!!errors.comment}>
        <FieldLabel htmlFor="review-comment">{t("review.comment")}</FieldLabel>
        <Textarea
          id="review-comment"
          rows={3}
          maxLength={1000}
          aria-invalid={!!errors.comment}
          {...form.register("comment")}
        />
        <FieldError errors={[errors.comment]} />
      </Field>
      {saved?.is_hidden && (
        <p className="text-sm text-muted-foreground">
          {t("review.hiddenNote")}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          className="w-fit"
          disabled={isSubmitting || (!!saved && !isDirty)}
        >
          {isSubmitting && <Loader2Icon className="animate-spin" aria-hidden />}
          {saved ? t("review.update") : t("review.submit")}
        </Button>
        {saved && (
          <Button
            type="button"
            variant="ghost"
            disabled={isSubmitting}
            onClick={() => {
              form.reset();
              setEditing(false);
            }}
          >
            {t("common.cancel")}
          </Button>
        )}
      </div>
    </form>
  );
}
