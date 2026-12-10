import { PhasePlaceholder } from "@/components/shared/phase-placeholder";

export default function Page() {
  return (
    <PhasePlaceholder
      title="Register your ration shop"
      phase="Phase 3"
      roles={["user", "shop_admin", "super_admin"]}
    />
  );
}
