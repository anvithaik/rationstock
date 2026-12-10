import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { requireRole } from "@/lib/auth/session";
import type { UserRole } from "@/lib/auth/routing";

const ROLE_LABEL: Record<UserRole, string> = {
  user: "Card holder",
  shop_admin: "Shop owner",
  super_admin: "Super Admin",
};

/**
 * TEMPORARY page body used until the real page is built in a later phase.
 * It shows who is logged in, so role-based redirects can be tested now.
 */
export function PhasePlaceholder({
  title,
  phase,
  roles,
}: {
  title: string;
  phase: string;
  /** Who may see this page (double-checks what proxy.ts already enforced). */
  roles: UserRole[];
}) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-8">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-muted-foreground">This page is built in {phase}.</p>
      <Suspense fallback={<Skeleton className="h-20 w-full" />}>
        <SignedInAs roles={roles} />
      </Suspense>
    </main>
  );
}

async function SignedInAs({ roles }: { roles: UserRole[] }) {
  // Re-checks the session and role on the server (never trust the client).
  const user = await requireRole(roles);

  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-sm text-muted-foreground">Logged in as</p>
      <p className="text-lg font-semibold">{user.fullName ?? user.email}</p>
      <p className="text-sm">
        Role: <strong>{ROLE_LABEL[user.role]}</strong>
        {user.shopStatus ? ` · Shop: ${user.shopStatus}` : ""}
        {` · Onboarded: ${user.onboarded ? "yes" : "no"}`}
      </p>
    </div>
  );
}
