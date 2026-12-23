"use client";

import { PencilIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { setBannerActive } from "@/actions/banners";
import {
  BannerForm,
  type EditableBanner,
} from "@/components/dashboard/banner-form";
import { useT } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";

/** The on/off switch next to each banner. */
export function BannerActiveSwitch({
  id,
  isActive,
  label,
}: {
  id: string;
  isActive: boolean;
  label: string;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Switch
      checked={isActive}
      disabled={pending}
      aria-label={label}
      onCheckedChange={(next) =>
        startTransition(async () => {
          const result = await setBannerActive(id, next);
          if (!result.ok) {
            toast.error(result.message);
            return;
          }
          toast.success(
            next ? t("owner.bannerForm.on") : t("owner.bannerForm.offToast"),
          );
          router.refresh();
        })
      }
    />
  );
}

/** "Edit" opens the same form in a dialog. */
export function BannerEditDialog({
  shopId,
  today,
  banner,
}: {
  shopId: string;
  today: string;
  banner: EditableBanner;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <PencilIcon aria-hidden />
        {t("owner.bannerForm.edit")}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("owner.bannerForm.editTitle")}</DialogTitle>
          <DialogDescription>
            {t("owner.bannerForm.editBody")}
          </DialogDescription>
        </DialogHeader>
        {/* Mounted only while open → starts from the saved values each time. */}
        {open && (
          <BannerForm
            shopId={shopId}
            today={today}
            banner={banner}
            onDone={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
