import { PhasePlaceholder } from "@/components/shared/phase-placeholder";

export default function Page() {
  return (
    <PhasePlaceholder
      title="Super Admin panel"
      phase="Phase 4"
      roles={["super_admin"]}
    />
  );
}
