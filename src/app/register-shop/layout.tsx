import { AppHeader } from "@/components/shared/app-header";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader section="Shop registration" />
      {children}
    </>
  );
}
