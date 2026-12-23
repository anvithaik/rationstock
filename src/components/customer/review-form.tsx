"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, StarIcon } from "lucide-react";
import { useRouter } from "next/navigation";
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

/** "Rate this shop": one review per customer, editable (spec 7.1). */
export function ReviewForm({
  existing,
}: {
  existing: {
    rating: number;
    comment: string | null;
    is_hidden: boolean;
  } | null;
}) {
  const t = useT();
  const router = useRouter();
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
    toast.success(existing ? t("review.updated") : t("review.thanks"));
    form.reset(values);
    router.refresh();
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
      {existing?.is_hidden && (
        <p className="text-sm text-muted-foreground">
          {t("review.hiddenNote")}
        </p>
      )}
      <Button
        type="submit"
        className="w-fit"
        disabled={isSubmitting || (!!existing && !isDirty)}
      >
        {isSubmitting && <Loader2Icon className="animate-spin" aria-hidden />}
        {existing ? t("review.update") : t("review.submit")}
      </Button>
    </form>
  );
}
