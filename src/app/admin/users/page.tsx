import { SearchIcon } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";

import { AdminPage } from "@/components/admin/admin-page";
import { NativeSelect } from "@/components/shared/native-select";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireRole } from "@/lib/auth/session";
import {
  CARD_TYPE_INFO,
  ROLE_LABELS,
  USER_ROLES,
  type UserRole,
} from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { cn, firstParam } from "@/lib/utils";
import { formatDateIST } from "@/lib/utils/time";
import { sanitizeSearch } from "@/lib/validations/admin";

const PAGE_SIZE = 25;

export default function Page({ searchParams }: PageProps<"/admin/users">) {
  return (
    <AdminPage
      title="Users"
      description="Everyone who has signed in. Read-only."
    >
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <UserList searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

function isUserRole(value: string): value is UserRole {
  return (USER_ROLES as readonly string[]).includes(value);
}

async function UserList({
  searchParams,
}: {
  searchParams: PageProps<"/admin/users">["searchParams"];
}) {
  await requireRole(["super_admin"]);
  const params = await searchParams;
  const q = sanitizeSearch(firstParam(params.q));
  const role = firstParam(params.role);
  const page = Math.max(1, Number.parseInt(firstParam(params.page), 10) || 1);

  const supabase = await createClient();
  let query = supabase
    .from("profiles")
    .select(
      "id, full_name, email, role, card_type, district, onboarded, created_at",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%`);
  if (isUserRole(role)) query = query.eq("role", role);

  const { data: users, count } = await query;
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  /** Same filters, another page number. */
  function pageHref(target: number): string {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (isUserRole(role)) search.set("role", role);
    search.set("page", String(target));
    return `/admin/users?${search.toString()}`;
  }

  return (
    <div className="flex flex-col gap-4">
      <Form
        action="/admin/users"
        className="grid gap-3 sm:grid-cols-[1fr_12rem_auto]"
      >
        <Input
          name="q"
          defaultValue={q}
          placeholder="Search name or email"
          aria-label="Search users"
        />
        <NativeSelect
          name="role"
          defaultValue={isUserRole(role) ? role : ""}
          aria-label="Role"
        >
          <option value="">All roles</option>
          {USER_ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </NativeSelect>
        <Button type="submit">
          <SearchIcon aria-hidden />
          Search
        </Button>
      </Form>

      {!users || users.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
          No users match.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Card</TableHead>
                <TableHead>District</TableHead>
                <TableHead>Joined</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <span className="font-medium">{user.full_name ?? "—"}</span>
                    <span className="block text-sm text-muted-foreground">
                      {user.email}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{ROLE_LABELS[user.role]}</Badge>
                    {user.role === "user" && !user.onboarded && (
                      <span className="block text-xs text-muted-foreground">
                        Onboarding not finished
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {user.card_type ? (
                      <span
                        className={cn(
                          "rounded px-2 py-0.5 text-xs font-bold",
                          CARD_TYPE_INFO[user.card_type].badgeClass,
                        )}
                      >
                        {user.card_type}
                      </span>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>{user.district ?? "—"}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {formatDateIST(user.created_at)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <nav
        aria-label="Pages"
        className="flex flex-wrap items-center justify-between gap-3 text-sm"
      >
        <span className="text-muted-foreground">
          {total} user{total === 1 ? "" : "s"} · page {Math.min(page, pages)} of{" "}
          {pages}
        </span>
        <div className="flex gap-2">
          {page > 1 && (
            <Link
              href={pageHref(page - 1)}
              className={buttonVariants({ variant: "outline" })}
            >
              Previous
            </Link>
          )}
          {page < pages && (
            <Link
              href={pageHref(page + 1)}
              className={buttonVariants({ variant: "outline" })}
            >
              Next
            </Link>
          )}
        </div>
      </nav>
    </div>
  );
}
