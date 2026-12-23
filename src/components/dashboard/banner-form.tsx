"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ImageIcon, ImagePlusIcon, Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { createBanner, updateBanner } from "@/actions/banners";
import { useT } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { STORAGE_BUCKETS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { compressImage, type CompressedImage } from "@/lib/utils/image";
import { newBannerPath } from "@/lib/utils/storage";
import {
  bannerDays,
  bannerDetailsSchema,
  type BannerDetailsInput,
} from "@/lib/validations/banner";

export type EditableBanner = {
  id: string;
  image_url: string;
  title: string | null;
  link_text: string | null;
  is_active: boolean;
  starts_at: string;
  ends_at: string | null;
};

/**
 * Add a banner (no `banner`) or edit one (`banner` given, used in a dialog).
 * The image is shrunk in the browser (same code as the shop photo), wide
 * banners look best: about 2 : 1 (e.g. 1200 × 600).
 */
export function BannerForm({
  shopId,
  today,
  banner,
  onDone,
}: {
  shopId: string;
  today: string;
  banner?: EditableBanner;
  onDone?: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const ids = useId();
  const [image, setImage] = useState<CompressedImage | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const defaults: BannerDetailsInput = banner
    ? {
        title: banner.title ?? "",
        linkText: banner.link_text ?? "",
        isActive: banner.is_active,
        ...bannerDays(banner.starts_at, banner.ends_at),
      }
    : {
        title: "",
        linkText: "",
        isActive: true,
        startDate: today,
        endDate: "",
      };

  const form = useForm<BannerDetailsInput>({
    resolver: zodResolver(bannerDetailsSchema),
    defaultValues: defaults,
  });
  const { errors, isSubmitting } = form.formState;

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function onImageChosen(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImageBusy(true);
    setImageError(null);
    try {
      const compressed = await compressImage(file);
      setImage(compressed);
      setPreview(URL.createObjectURL(compressed.blob));
    } catch (error) {
      event.target.value = "";
      setImageError(
        t.maybe(error instanceof Error ? error.message : "owner.image.cantUse"),
      );
    } finally {
      setImageBusy(false);
    }
  }

  /** Browser → Storage. Returns the path, or null if it failed. */
  async function upload(): Promise<string | null> {
    if (!image) return null;
    const path = newBannerPath(shopId, image.extension);
    const { error } = await createClient()
      .storage.from(STORAGE_BUCKETS.banners)
      .upload(path, image.blob, {
        contentType: image.contentType,
        cacheControl: "31536000",
        upsert: false,
      });
    return error ? null : path;
  }

  async function onSubmit(values: BannerDetailsInput) {
    if (!banner && !image) {
      setImageError(t("owner.bannerForm.chooseImage"));
      return;
    }
    if (!banner && values.endDate && values.endDate < today) {
      form.setError("endDate", {
        message: t("owner.bannerForm.endPassed"),
      });
      return;
    }

    const path = image ? await upload() : null;
    if (image && !path) {
      toast.error(t("owner.image.uploadFailed"));
      return;
    }

    const result = banner
      ? await updateBanner(banner.id, values, path)
      : await createBanner(path!, values);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }

    toast.success(
      banner ? t("owner.bannerForm.updated") : t("owner.bannerForm.added"),
    );
    if (!banner) {
      form.reset(defaults);
      setImage(null);
      setPreview(null);
    }
    onDone?.();
    router.refresh();
  }

  const shownImage = preview ?? banner?.image_url ?? null;
  const busy = isSubmitting || imageBusy;

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      className="flex flex-col gap-4"
    >
      <Field data-invalid={!!imageError}>
        <FieldLabel htmlFor={`${ids}-image`}>
          {t("owner.bannerForm.image")}
        </FieldLabel>
        <div className="flex aspect-[2/1] w-full items-center justify-center overflow-hidden rounded-xl border bg-muted">
          {shownImage ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview / public Storage URL
            <img
              src={shownImage}
              alt={t("owner.bannerForm.preview")}
              className="size-full object-cover"
            />
          ) : (
            <ImageIcon className="size-10 text-muted-foreground" aria-hidden />
          )}
        </div>
        <Input
          id={`${ids}-image`}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={onImageChosen}
          disabled={busy}
        />
        <FieldDescription>
          {t("owner.bannerForm.wide")}
          {banner && t("owner.bannerForm.replaceOnly")}
        </FieldDescription>
        <FieldError>{imageError}</FieldError>
      </Field>

      <Field data-invalid={!!errors.title}>
        <FieldLabel htmlFor={`${ids}-title`}>
          {t("owner.bannerForm.title")}
        </FieldLabel>
        <Input
          id={`${ids}-title`}
          maxLength={120}
          placeholder={t("owner.bannerForm.titlePlaceholder")}
          aria-invalid={!!errors.title}
          {...form.register("title")}
        />
        <FieldError errors={[errors.title]} />
      </Field>

      <Field data-invalid={!!errors.linkText}>
        <FieldLabel htmlFor={`${ids}-note`}>
          {t("owner.bannerForm.note")}
        </FieldLabel>
        <Input
          id={`${ids}-note`}
          maxLength={120}
          placeholder={t("owner.bannerForm.notePlaceholder")}
          aria-invalid={!!errors.linkText}
          {...form.register("linkText")}
        />
        <FieldError errors={[errors.linkText]} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={!!errors.startDate}>
          <FieldLabel htmlFor={`${ids}-start`}>
            {t("owner.bannerForm.from")}
          </FieldLabel>
          <Input
            id={`${ids}-start`}
            type="date"
            aria-invalid={!!errors.startDate}
            {...form.register("startDate")}
          />
          <FieldError errors={[errors.startDate]} />
        </Field>
        <Field data-invalid={!!errors.endDate}>
          <FieldLabel htmlFor={`${ids}-end`}>
            {t("owner.bannerForm.until")}
          </FieldLabel>
          <Input
            id={`${ids}-end`}
            type="date"
            min={today}
            aria-invalid={!!errors.endDate}
            {...form.register("endDate")}
          />
          <FieldError errors={[errors.endDate]} />
        </Field>
      </div>

      <Controller
        control={form.control}
        name="isActive"
        render={({ field }) => (
          <Field orientation="horizontal">
            <Checkbox
              id={`${ids}-active`}
              checked={field.value}
              onCheckedChange={(on) => field.onChange(on === true)}
            />
            <FieldLabel htmlFor={`${ids}-active`} className="font-normal">
              {t("owner.bannerForm.active")}
            </FieldLabel>
          </Field>
        )}
      />

      <Button type="submit" disabled={busy} className="self-start">
        {busy ? (
          <Loader2Icon className="animate-spin" aria-hidden />
        ) : (
          <ImagePlusIcon aria-hidden />
        )}
        {banner ? t("owner.bannerForm.save") : t("owner.bannerForm.addButton")}
      </Button>
    </form>
  );
}
