"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, LocateFixedIcon, MapPinIcon, XIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { updateCustomerProfile } from "@/actions/customer";
import { saveCustomerProfile } from "@/actions/onboarding";
import {
  notifyLanguageChange,
  useT,
} from "@/components/i18n/language-provider";
import { CardTypePicker } from "@/components/onboarding/card-type-picker";
import { NativeSelect } from "@/components/shared/native-select";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useCurrentLocation } from "@/hooks/use-current-location";
import { KERALA_DISTRICTS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import {
  customerOnboardingSchema,
  type CustomerOnboardingInput,
  type CustomerOnboardingValues,
} from "@/lib/validations/customer";

const LANGUAGE_OPTIONS = [
  { value: "en", label: "English" },
  { value: "ml", label: "മലയാളം" },
] as const;

export function CustomerOnboardingForm({
  defaultValues,
  mode = "onboarding",
}: {
  defaultValues: Partial<CustomerOnboardingInput>;
  /** "profile": the /profile page — save in place instead of moving on. */
  mode?: "onboarding" | "profile";
}) {
  const t = useT();
  const router = useRouter();
  const form = useForm<
    CustomerOnboardingInput,
    unknown,
    CustomerOnboardingValues
  >({
    resolver: zodResolver(customerOnboardingSchema),
    defaultValues: {
      district: undefined,
      place: "",
      phone: "",
      lat: null,
      lng: null,
      preferredLanguage: t.lang,
      ...defaultValues,
    },
  });
  const { errors, isSubmitting } = form.formState;
  const { state: gps, locate } = useCurrentLocation();

  const lat = useWatch({ control: form.control, name: "lat" });
  const lng = useWatch({ control: form.control, name: "lng" });
  const hasLocation = lat !== null && lng !== null;

  async function addLocation() {
    const position = await locate();
    if (position) {
      form.setValue("lat", position.lat, { shouldDirty: true });
      form.setValue("lng", position.lng, { shouldDirty: true });
    }
  }

  function removeLocation() {
    form.setValue("lat", null, { shouldDirty: true });
    form.setValue("lng", null, { shouldDirty: true });
  }

  async function onSubmit(values: CustomerOnboardingValues) {
    if (mode === "profile") {
      const result = await updateCustomerProfile(values);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(t("profile.saved"));
      form.reset(values);
      // The action also saved the language cookie: switch the screen now.
      notifyLanguageChange();
      router.refresh();
      return;
    }
    // On success the server redirects to /shops/select.
    const result = await saveCustomerProfile(values);
    if (result && !result.ok) toast.error(result.message);
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <FieldSet>
          <FieldLegend>{t("onboarding.yourCard")}</FieldLegend>
          <FieldDescription>{t("onboarding.cardHelp")}</FieldDescription>
          <Controller
            control={form.control}
            name="cardType"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <CardTypePicker
                  value={field.value}
                  onChange={field.onChange}
                  invalid={fieldState.invalid}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        </FieldSet>

        <Field data-invalid={!!errors.district}>
          <FieldLabel htmlFor="district">{t("onboarding.district")}</FieldLabel>
          <NativeSelect
            id="district"
            aria-invalid={!!errors.district}
            {...form.register("district")}
          >
            <option value="">{t("onboarding.chooseDistrict")}</option>
            {KERALA_DISTRICTS.map((district) => (
              <option key={district} value={district}>
                {district}
              </option>
            ))}
          </NativeSelect>
          <FieldError errors={[errors.district]} />
        </Field>

        <Field data-invalid={!!errors.place}>
          <FieldLabel htmlFor="place">{t("onboarding.place")}</FieldLabel>
          <Input
            id="place"
            placeholder={t("onboarding.placePlaceholder")}
            autoComplete="address-level2"
            aria-invalid={!!errors.place}
            {...form.register("place")}
          />
          <FieldError errors={[errors.place]} />
        </Field>

        <Field>
          <FieldLabel>{t("onboarding.location")}</FieldLabel>
          <FieldDescription>{t("onboarding.locationHelp")}</FieldDescription>
          {hasLocation ? (
            <div className="flex items-center gap-2 rounded-lg border p-3">
              <MapPinIcon className="size-5 text-primary" aria-hidden />
              <span className="flex-1 text-sm">
                {t("onboarding.locationAdded")}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={removeLocation}
                aria-label={t("onboarding.removeLocation")}
              >
                <XIcon />
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={addLocation}
              disabled={gps.status === "loading"}
            >
              {gps.status === "loading" ? (
                <Loader2Icon className="animate-spin" aria-hidden />
              ) : (
                <LocateFixedIcon aria-hidden />
              )}
              {t("onboarding.useLocation")}
            </Button>
          )}
          {gps.status === "error" && (
            <p className="text-sm text-destructive" role="alert">
              {gps.message}
            </p>
          )}
          <FieldError errors={[errors.lat]} />
        </Field>

        <Field data-invalid={!!errors.phone}>
          <FieldLabel htmlFor="phone">{t("onboarding.mobile")}</FieldLabel>
          <Input
            id="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            placeholder={t("onboarding.mobilePlaceholder")}
            aria-invalid={!!errors.phone}
            {...form.register("phone")}
          />
          <FieldError errors={[errors.phone]} />
        </Field>

        <FieldSet>
          <FieldLegend variant="label">{t("language.label")}</FieldLegend>
          <Controller
            control={form.control}
            name="preferredLanguage"
            render={({ field }) => (
              <div
                role="radiogroup"
                aria-label={t("language.label")}
                className="grid grid-cols-2 gap-3"
              >
                {LANGUAGE_OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className={cn(
                      "flex h-11 cursor-pointer items-center justify-center rounded-lg border-2 font-medium has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                      field.value === option.value
                        ? "border-primary bg-primary/5"
                        : "border-border",
                    )}
                  >
                    <input
                      type="radio"
                      className="sr-only"
                      name={field.name}
                      value={option.value}
                      checked={field.value === option.value}
                      onChange={() => field.onChange(option.value)}
                    />
                    <span lang={option.value}>{option.label}</span>
                  </label>
                ))}
              </div>
            )}
          />
        </FieldSet>

        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting && <Loader2Icon className="animate-spin" aria-hidden />}
          {mode === "profile"
            ? t("onboarding.saveChanges")
            : t("onboarding.saveAndChoose")}
        </Button>
      </FieldGroup>
    </form>
  );
}
