"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ImageIcon, Loader2Icon, MapPinIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import {
  registerShop,
  resubmitShop,
  saveShopPhoto,
  updateShopProfile,
} from "@/actions/shops";
import { LocationPicker } from "@/components/shared/location-picker";
import { NativeSelect } from "@/components/shared/native-select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useReverseGeocode } from "@/hooks/use-reverse-geocode";
import { KERALA_DISTRICTS, STORAGE_BUCKETS } from "@/lib/constants";
import {
  planAutofill,
  type AutofillField,
  type AutofillValues,
  type FoundAddress,
} from "@/lib/geo/nominatim";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { compressImage, type CompressedImage } from "@/lib/utils/image";
import { newShopPhotoPath } from "@/lib/utils/storage";
import {
  shopFormSchema,
  WEEK_DAYS,
  type ShopFormDefaults,
  type ShopFormInput,
  type ShopFormValues,
} from "@/lib/validations/shop";

type Props =
  | { mode: "create"; defaultValues: Partial<ShopFormInput> }
  | {
      mode: "resubmit";
      shopId: string;
      defaultValues: ShopFormDefaults;
      currentPhotoUrl: string | null;
    }
  | {
      /** Dashboard Profile: ARD read-only, no declaration (Phase 5). */
      mode: "profile";
      shopId: string;
      defaultValues: ShopFormDefaults;
      currentPhotoUrl: string | null;
    };

export function ShopRegistrationForm(props: Props) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<CompressedImage | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  const form = useForm<ShopFormInput, unknown, ShopFormValues>({
    resolver: zodResolver(shopFormSchema),
    defaultValues: {
      shopName: "",
      ownerName: "",
      ardNumber: "",
      mobile: "",
      phone: "",
      address: "",
      place: "",
      taluk: "",
      pincode: "",
      openingTime: "",
      closingTime: "",
      lunchStart: "",
      lunchEnd: "",
      weeklyOff: [],
      declaration: false,
      ...props.defaultValues,
    },
  });
  const { errors, isSubmitting } = form.formState;

  const lat = useWatch({ control: form.control, name: "lat" });
  const lng = useWatch({ control: form.control, name: "lng" });
  const location =
    typeof lat === "number" && typeof lng === "number" ? { lat, lng } : null;
  const locationError = errors.lat ?? errors.lng;

  // Location -> place / pincode / district (reverse geocoding).
  // Empty fields are filled; typed ones are only suggested (decision).
  const [filled, setFilled] = useState<AutofillField[]>([]);
  const [suggestion, setSuggestion] = useState<AutofillValues>({});
  const geocode = useReverseGeocode((found: FoundAddress) => {
    const { fill, suggest } = planAutofill(
      {
        place: form.getValues("place") ?? "",
        pincode: form.getValues("pincode") ?? "",
        district: form.getValues("district") ?? "",
      },
      found,
    );
    applyValues(fill);
    setFilled(Object.keys(fill) as AutofillField[]);
    setSuggestion(suggest);
  });

  function applyValues(values: AutofillValues) {
    for (const [field, value] of Object.entries(values)) {
      form.setValue(field as AutofillField, value, {
        shouldValidate: true,
        shouldDirty: true,
      });
    }
  }

  // Free the preview image's memory when it changes or the form closes.
  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  async function onPhotoChosen(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    try {
      const compressed = await compressImage(file);
      setPhoto(compressed);
      setPhotoPreview(URL.createObjectURL(compressed.blob));
    } catch (error) {
      setPhoto(null);
      setPhotoPreview(null);
      event.target.value = "";
      toast.error(
        error instanceof Error ? error.message : "Could not use this photo.",
      );
    } finally {
      setPhotoBusy(false);
    }
  }

  /** Browser -> Storage upload (RLS: only into this shop's own folder). */
  async function uploadPhoto(shopId: string): Promise<boolean> {
    if (!photo) return true;
    const path = newShopPhotoPath(shopId, photo.extension);
    const supabase = createClient();
    const { error } = await supabase.storage
      .from(STORAGE_BUCKETS.shopPhotos)
      .upload(path, photo.blob, {
        contentType: photo.contentType,
        cacheControl: "31536000",
        upsert: false,
      });
    if (error) return false;
    const result = await saveShopPhoto(path);
    return result.ok;
  }

  async function onSubmit(values: ShopFormValues) {
    setFormError(null);

    if (props.mode === "profile") {
      const result = await updateShopProfile(values);
      if (!result.ok) {
        setFormError(result.message);
        return;
      }
      if (photo && !(await uploadPhoto(props.shopId))) {
        toast.warning("Details saved, but the photo could not be uploaded.");
      } else {
        toast.success("Shop details saved.");
      }
      setPhoto(null);
      router.refresh();
      return;
    }

    if (props.mode === "resubmit") {
      // Upload first: once resubmitted (pending) the shop is read-only.
      if (photo && !(await uploadPhoto(props.shopId))) {
        toast.error("The photo could not be uploaded. Please try again.");
        return;
      }
      const result = await resubmitShop(values);
      if (!result.ok) {
        setFormError(result.message);
        return;
      }
      toast.success("Sent for approval again.");
    } else {
      const result = await registerShop(values);
      if (!result.ok) {
        if (result.field === "ardNumber") {
          form.setError("ardNumber", { message: result.message });
          form.setFocus("ardNumber");
        } else {
          setFormError(result.message);
        }
        return;
      }
      const photoSaved = await uploadPhoto(result.data.shopId);
      if (photoSaved) {
        toast.success("Shop registered! Waiting for approval.");
      } else {
        // The shop IS registered; only the optional photo failed.
        toast.warning(
          "Shop registered, but the photo could not be uploaded. The Super Admin can still review your shop.",
        );
      }
    }

    router.replace("/register-shop/status");
    router.refresh();
  }

  const currentPhoto =
    photoPreview ??
    (props.mode !== "create" ? props.currentPhotoUrl : null) ??
    null;
  const busy = isSubmitting || photoBusy;
  const isProfile = props.mode === "profile";

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        {/* ---------------------------------------------------- shop */}
        <FieldSet>
          <FieldLegend>Shop details</FieldLegend>

          <Field data-invalid={!!errors.shopName}>
            <FieldLabel htmlFor="shopName">Shop name *</FieldLabel>
            <Input
              id="shopName"
              aria-invalid={!!errors.shopName}
              {...form.register("shopName")}
            />
            <FieldError errors={[errors.shopName]} />
          </Field>

          <Field data-invalid={!!errors.ownerName}>
            <FieldLabel htmlFor="ownerName">Owner name *</FieldLabel>
            <Input
              id="ownerName"
              autoComplete="name"
              aria-invalid={!!errors.ownerName}
              {...form.register("ownerName")}
            />
            <FieldError errors={[errors.ownerName]} />
          </Field>

          <Field data-invalid={!!errors.ardNumber}>
            <FieldLabel htmlFor="ardNumber">ARD number *</FieldLabel>
            <Input
              id="ardNumber"
              autoCapitalize="characters"
              readOnly={isProfile}
              className={isProfile ? "bg-muted" : undefined}
              aria-invalid={!!errors.ardNumber}
              {...form.register("ardNumber")}
            />
            <FieldDescription>
              {isProfile
                ? "The ARD number can't be changed after approval."
                : "The Authorised Ration Depot number of your shop. It can't be changed after approval."}
            </FieldDescription>
            <FieldError errors={[errors.ardNumber]} />
          </Field>

          <Field data-invalid={!!errors.mobile}>
            <FieldLabel htmlFor="mobile">Mobile number *</FieldLabel>
            <Input
              id="mobile"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={10}
              aria-invalid={!!errors.mobile}
              {...form.register("mobile")}
            />
            <FieldError errors={[errors.mobile]} />
          </Field>

          <Field data-invalid={!!errors.phone}>
            <FieldLabel htmlFor="phone">Landline (optional)</FieldLabel>
            <Input
              id="phone"
              type="tel"
              inputMode="tel"
              aria-invalid={!!errors.phone}
              {...form.register("phone")}
            />
            <FieldError errors={[errors.phone]} />
          </Field>
        </FieldSet>

        <FieldSeparator />

        {/* ------------------------------------------------- address */}
        <FieldSet>
          <FieldLegend>Address</FieldLegend>

          <Field data-invalid={!!errors.address}>
            <FieldLabel htmlFor="address">Address (optional)</FieldLabel>
            <Textarea
              id="address"
              rows={2}
              autoComplete="street-address"
              aria-invalid={!!errors.address}
              {...form.register("address")}
            />
            <FieldError errors={[errors.address]} />
          </Field>

          <Field data-invalid={!!errors.place}>
            <FieldLabel htmlFor="place">Place *</FieldLabel>
            <Input
              id="place"
              placeholder="Town or village"
              aria-invalid={!!errors.place}
              {...form.register("place")}
            />
            <FieldError errors={[errors.place]} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.taluk}>
              <FieldLabel htmlFor="taluk">Taluk (optional)</FieldLabel>
              <Input
                id="taluk"
                aria-invalid={!!errors.taluk}
                {...form.register("taluk")}
              />
              <FieldError errors={[errors.taluk]} />
            </Field>

            <Field data-invalid={!!errors.pincode}>
              <FieldLabel htmlFor="pincode">Pincode (optional)</FieldLabel>
              <Input
                id="pincode"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={6}
                aria-invalid={!!errors.pincode}
                {...form.register("pincode")}
              />
              <FieldError errors={[errors.pincode]} />
            </Field>
          </div>

          <Field data-invalid={!!errors.district}>
            <FieldLabel htmlFor="district">District *</FieldLabel>
            <NativeSelect
              id="district"
              aria-invalid={!!errors.district}
              {...form.register("district")}
            >
              <option value="">Choose a district</option>
              {KERALA_DISTRICTS.map((district) => (
                <option key={district} value={district}>
                  {district}
                </option>
              ))}
            </NativeSelect>
            <FieldError errors={[errors.district]} />
          </Field>
        </FieldSet>

        <FieldSeparator />

        {/* ------------------------------------------------ location */}
        <FieldSet>
          <FieldLegend>Shop location *</FieldLegend>
          <FieldDescription>
            Customers use this to find the nearest shop. Stand at the shop and
            use your current location, or tap the place on the map.
          </FieldDescription>
          <Field data-invalid={!!locationError}>
            <LocationPicker
              value={location}
              onChange={(position) => {
                form.setValue("lat", position.lat, { shouldValidate: true });
                form.setValue("lng", position.lng, { shouldValidate: true });
                setFilled([]);
                setSuggestion({});
                geocode.lookup(position);
              }}
              invalid={!!locationError}
            />
            <FieldError errors={[locationError]} />
            <AutofillNote
              state={geocode.state}
              filled={filled}
              suggestion={suggestion}
              onUse={() => {
                applyValues(suggestion);
                setFilled(Object.keys(suggestion) as AutofillField[]);
                setSuggestion({});
              }}
            />
          </Field>
        </FieldSet>

        <FieldSeparator />

        {/* ------------------------------------------------- timings */}
        <FieldSet>
          <FieldLegend>Timings</FieldLegend>

          <div className="grid grid-cols-2 gap-4">
            <Field data-invalid={!!errors.openingTime}>
              <FieldLabel htmlFor="openingTime">Opens at *</FieldLabel>
              <Input
                id="openingTime"
                type="time"
                aria-invalid={!!errors.openingTime}
                {...form.register("openingTime")}
              />
              <FieldError errors={[errors.openingTime]} />
            </Field>
            <Field data-invalid={!!errors.closingTime}>
              <FieldLabel htmlFor="closingTime">Closes at *</FieldLabel>
              <Input
                id="closingTime"
                type="time"
                aria-invalid={!!errors.closingTime}
                {...form.register("closingTime")}
              />
              <FieldError errors={[errors.closingTime]} />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field data-invalid={!!errors.lunchStart}>
              <FieldLabel htmlFor="lunchStart">Lunch from</FieldLabel>
              <Input
                id="lunchStart"
                type="time"
                aria-invalid={!!errors.lunchStart}
                {...form.register("lunchStart")}
              />
              <FieldError errors={[errors.lunchStart]} />
            </Field>
            <Field data-invalid={!!errors.lunchEnd}>
              <FieldLabel htmlFor="lunchEnd">Lunch until</FieldLabel>
              <Input
                id="lunchEnd"
                type="time"
                aria-invalid={!!errors.lunchEnd}
                {...form.register("lunchEnd")}
              />
              <FieldError errors={[errors.lunchEnd]} />
            </Field>
          </div>
          <FieldDescription>
            Lunch break is optional. Leave both empty if there is none.
          </FieldDescription>

          <Controller
            control={form.control}
            name="weeklyOff"
            render={({ field }) => (
              <FieldSet>
                <FieldLegend variant="label">Weekly off days</FieldLegend>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {WEEK_DAYS.map((day) => {
                    const checked = field.value.includes(day.value);
                    return (
                      <label
                        key={day.value}
                        className={cn(
                          "flex h-11 cursor-pointer items-center justify-center rounded-lg border-2 text-sm font-medium has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                          checked
                            ? "border-primary bg-primary/5"
                            : "border-border",
                        )}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={checked}
                          onChange={() =>
                            field.onChange(
                              checked
                                ? field.value.filter((d) => d !== day.value)
                                : [...field.value, day.value],
                            )
                          }
                        />
                        {day.label}
                      </label>
                    );
                  })}
                </div>
              </FieldSet>
            )}
          />
        </FieldSet>

        <FieldSeparator />

        {/* --------------------------------------------------- photo */}
        <Field>
          <FieldLabel htmlFor="photo">Shop photo (optional)</FieldLabel>
          <div className="flex items-center gap-3">
            <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
              {currentPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element -- local preview / storage URL
                <img
                  src={currentPhoto}
                  alt="Shop photo preview"
                  className="size-full object-cover"
                />
              ) : (
                <ImageIcon
                  className="size-8 text-muted-foreground"
                  aria-hidden
                />
              )}
            </div>
            <Input
              id="photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onPhotoChosen}
              disabled={busy}
            />
          </div>
          <FieldDescription>
            {photoBusy
              ? "Preparing photo…"
              : photo
                ? `Photo ready (${Math.round(photo.blob.size / 1024)} KB).`
                : "A clear photo of the shop front helps customers find it."}
          </FieldDescription>
        </Field>

        <FieldSeparator />

        {/* --------------------------------------------- declaration */}
        {!isProfile && (
          <Controller
            control={form.control}
            name="declaration"
            render={({ field, fieldState }) => (
              <Field orientation="horizontal" data-invalid={fieldState.invalid}>
                <Checkbox
                  id="declaration"
                  checked={field.value}
                  onCheckedChange={(checked) =>
                    field.onChange(checked === true)
                  }
                  aria-invalid={fieldState.invalid}
                />
                <div className="flex flex-col gap-1">
                  <FieldLabel htmlFor="declaration" className="font-normal">
                    I confirm I am the licensed owner/operator of this ration
                    shop.
                  </FieldLabel>
                  <FieldError errors={[fieldState.error]} />
                </div>
              </Field>
            )}
          />
        )}

        {formError && (
          <Alert variant="destructive">
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" size="lg" disabled={busy}>
          {isSubmitting && <Loader2Icon className="animate-spin" aria-hidden />}
          {props.mode === "profile"
            ? "Save changes"
            : props.mode === "resubmit"
              ? "Save and resubmit"
              : "Submit for approval"}
        </Button>
      </FieldGroup>
    </form>
  );
}

const FIELD_LABELS: Record<AutofillField, string> = {
  place: "Place",
  pincode: "Pincode",
  district: "District",
};

/** Under the map: "Finding the place…", "Filled: Place, Pincode", or a suggestion. */
function AutofillNote({
  state,
  filled,
  suggestion,
  onUse,
}: {
  state: ReturnType<typeof useReverseGeocode>["state"];
  filled: AutofillField[];
  suggestion: AutofillValues;
  onUse: () => void;
}) {
  if (state.status === "idle") return null;
  if (state.status === "loading") {
    return (
      <p
        className="flex items-center gap-2 text-sm text-muted-foreground"
        aria-live="polite"
      >
        <Loader2Icon className="size-4 animate-spin" aria-hidden />
        Finding the place name…
      </p>
    );
  }
  if (state.status === "error") {
    return (
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {state.message}
      </p>
    );
  }

  const { found } = state;
  const suggested = Object.entries(suggestion) as [AutofillField, string][];
  if (!found.place && !found.pincode && !found.district) {
    return (
      <p className="text-sm text-muted-foreground" aria-live="polite">
        No place name found for this spot. Please type the place, pincode and
        district above.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2 text-sm" aria-live="polite">
      {filled.length > 0 && (
        <p className="flex items-center gap-2 text-green-700">
          <MapPinIcon className="size-4" aria-hidden />
          Filled from the map: {filled.map((f) => FIELD_LABELS[f]).join(", ")}.
          Please check them above.
        </p>
      )}
      {!found.pincode && (
        <p className="text-muted-foreground">
          The map has no pincode for this spot. Please type it.
        </p>
      )}
      {suggested.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/50 p-2">
          <span>
            The map says:{" "}
            {suggested
              .map(([field, value]) => `${FIELD_LABELS[field]} ${value}`)
              .join(" · ")}
          </span>
          <Button type="button" size="sm" variant="outline" onClick={onUse}>
            Use these
          </Button>
        </div>
      )}
    </div>
  );
}
