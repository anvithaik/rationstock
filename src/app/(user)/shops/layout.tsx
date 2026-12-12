import { AppHeader } from "@/components/shared/app-header";

/** Choosing a shop: just the red top bar (no menu yet during onboarding). */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader section="Card holder" />
      {children}
    </>
  );
}
