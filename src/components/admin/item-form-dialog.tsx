"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, PencilIcon, PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { saveItem } from "@/actions/admin";
import { NativeSelect } from "@/components/shared/native-select";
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
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ITEM_UNITS } from "@/lib/constants";
import {
  itemFormSchema,
  type ItemFormInput,
  type ItemFormValues,
} from "@/lib/validations/admin";

const EMPTY: ItemFormInput = {
  id: "",
  nameEn: "",
  nameMl: "",
  defaultUnit: "kg",
  keywords: "",
  sortOrder: "0",
  isActive: true,
};

/** "Add item" (no `item`) or "Edit" (with `item`). */
export function ItemFormDialog({ item }: { item?: ItemFormInput }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const isNew = !item;

  const form = useForm<ItemFormInput, unknown, ItemFormValues>({
    resolver: zodResolver(itemFormSchema),
    defaultValues: item ?? EMPTY,
  });
  const { errors, isSubmitting } = form.formState;

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) form.reset(item ?? EMPTY); // start fresh each time
  }

  async function onSubmit(values: ItemFormValues) {
    const result = await saveItem({
      ...values,
      sortOrder: String(values.sortOrder),
    });
    if (!result.ok) {
      if (result.field === "nameEn") {
        form.setError("nameEn", { message: result.message });
      } else {
        toast.error(result.message);
      }
      return;
    }
    toast.success(isNew ? "Item added." : "Item saved.");
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        render={
          isNew ? (
            <Button />
          ) : (
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Edit ${item.nameEn}`}
            />
          )
        }
      >
        {isNew ? (
          <>
            <PlusIcon aria-hidden />
            Add item
          </>
        ) : (
          <PencilIcon />
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="flex flex-col gap-4"
        >
          <DialogHeader>
            <DialogTitle>{isNew ? "Add item" : "Edit item"}</DialogTitle>
            <DialogDescription>
              {isNew
                ? "Existing shops will show this item after they set its stock."
                : "Changes apply to every shop."}
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field data-invalid={!!errors.nameEn}>
              <FieldLabel htmlFor="nameEn">Name (English)</FieldLabel>
              <Input
                id="nameEn"
                aria-invalid={!!errors.nameEn}
                {...form.register("nameEn")}
              />
              <FieldError errors={[errors.nameEn]} />
            </Field>

            <Field data-invalid={!!errors.nameMl}>
              <FieldLabel htmlFor="nameMl">Name (Malayalam)</FieldLabel>
              <Input
                id="nameMl"
                lang="ml"
                aria-invalid={!!errors.nameMl}
                {...form.register("nameMl")}
              />
              <FieldError errors={[errors.nameMl]} />
            </Field>

            <div className="grid grid-cols-2 gap-4">
              <Field data-invalid={!!errors.defaultUnit}>
                <FieldLabel htmlFor="defaultUnit">Unit</FieldLabel>
                <NativeSelect
                  id="defaultUnit"
                  aria-invalid={!!errors.defaultUnit}
                  {...form.register("defaultUnit")}
                >
                  {ITEM_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </NativeSelect>
                <FieldError errors={[errors.defaultUnit]} />
              </Field>

              <Field data-invalid={!!errors.sortOrder}>
                <FieldLabel htmlFor="sortOrder">Order</FieldLabel>
                <Input
                  id="sortOrder"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={999}
                  aria-invalid={!!errors.sortOrder}
                  {...form.register("sortOrder")}
                />
                <FieldError errors={[errors.sortOrder]} />
              </Field>
            </div>

            <Field data-invalid={!!errors.keywords}>
              <FieldLabel htmlFor="keywords">Voice keywords</FieldLabel>
              <Textarea
                id="keywords"
                rows={3}
                aria-invalid={!!errors.keywords}
                {...form.register("keywords")}
              />
              <FieldDescription>
                Words people say for this item, separated by commas. Example:
                rice, ari, അരി
              </FieldDescription>
              <FieldError errors={[errors.keywords]} />
            </Field>

            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <Field orientation="horizontal">
                  <Switch
                    id="isActive"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked)}
                  />
                  <FieldLabel htmlFor="isActive" className="font-normal">
                    Active (shown to shops and customers)
                  </FieldLabel>
                </Field>
              )}
            />
          </FieldGroup>

          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && (
                <Loader2Icon className="animate-spin" aria-hidden />
              )}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
