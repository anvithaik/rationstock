import { AppHeader } from "@/components/shared/app-header";
import { getT } from "@/lib/i18n/server";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const t = await getT();
  return (
    <>
      <AppHeader section={t("owner.nav.registration")} language />
      {children}
    </>
  );
}
