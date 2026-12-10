import { PhasePlaceholder } from "@/components/shared/phase-placeholder";

export default function Page() {
  return (
    <PhasePlaceholder
      title="Welcome to RationStock"
      phase="Phase 3"
      roles={["user"]}
    />
  );
}
