import { PhasePlaceholder } from "@/components/shared/phase-placeholder";

export default function Page() {
  return (
    <PhasePlaceholder
      title="Shop dashboard"
      phase="Phase 5"
      roles={["shop_admin"]}
    />
  );
}
