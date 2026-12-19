import "server-only";

import { createClient } from "@/lib/supabase/server";

/** Open wrong-stock reports (admin badge + overview). RLS: admin sees all. */
export async function countOpenReports(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("stock_reports")
    .select("*", { count: "exact", head: true })
    .eq("status", "open");
  return count ?? 0;
}
