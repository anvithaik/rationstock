import { AppHeader } from "@/components/shared/app-header";
import { getT } from "@/lib/i18n/server";

/** Choosing a shop: just the red top bar (no menu yet during onboarding). */
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const t = await getT();
  return (
    <>
      <AppHeader section={t("brand.cardHolder")} language />
      {children}
    </>
  );
}
