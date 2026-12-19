import { countOpenAppeals } from "@/lib/data/appeals";

/**
 * Number of open shop appeals, shown next to "Appeals" in the admin menu.
 * A server component passed INTO the client menu as a prop: the count is
 * read on the server, and router.refresh() after an admin action updates it.
 */
export async function OpenAppealsBadge() {
  return <NavCount count={await countOpenAppeals()} />;
}

/** The yellow number bubble at the end of a menu link (hidden at 0). */
export function NavCount({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span
      className="ml-auto min-w-6 rounded-full bg-secondary px-1.5 text-center text-xs leading-6 font-bold text-secondary-foreground tabular-nums"
      aria-label={`${count} open`}
    >
      {count}
    </span>
  );
}
