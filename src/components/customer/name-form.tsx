"use client";

import { Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { updateFullName } from "@/actions/customer";
import { useT } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** Profile: the customer's name (starts as the Google account name). */
export function NameForm({ initialName }: { initialName: string }) {
  const t = useT();
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [saved, setSaved] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await updateFullName(name);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setError(null);
      setSaved(name.trim());
      toast.success(t("profile.nameSaved"));
      router.refresh();
    });
  }

  return (
    <form onSubmit={save} noValidate className="flex items-start gap-2">
      <Field data-invalid={!!error} className="flex-1">
        <FieldLabel htmlFor="full-name">{t("profile.name")}</FieldLabel>
        <Input
          id="full-name"
          value={name}
          maxLength={80}
          autoComplete="name"
          aria-invalid={!!error}
          onChange={(e) => setName(e.target.value)}
        />
        {error && <FieldError>{error}</FieldError>}
      </Field>
      <Button
        type="submit"
        variant="outline"
        className="mt-7"
        disabled={pending || name.trim() === saved}
      >
        {pending && <Loader2Icon className="animate-spin" aria-hidden />}
        {t("common.save")}
      </Button>
    </form>
  );
}
