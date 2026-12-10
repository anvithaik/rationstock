import { PhasePlaceholder } from "@/components/shared/phase-placeholder";

export default function Page() {
  return (
    <PhasePlaceholder
      title="Registration status"
      phase="Phase 3"
      roles={["user", "shop_admin", "super_admin"]}
    />
  );
}
