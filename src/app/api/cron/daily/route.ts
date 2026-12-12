import { timingSafeEqual } from "node:crypto";

import { addDays, format, parseISO } from "date-fns";
import { connection, NextResponse, type NextRequest } from "next/server";

import { todayIST } from "@/lib/data/stock";
import { getCronSecret } from "@/lib/env.server";
import {
  holidayTomorrowText,
  langOf,
  staleStockText,
} from "@/lib/push/messages";
import { sendPush } from "@/lib/push/send";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/cron/daily — the "alarm clock" job (decision: 7 PM India time).
 *
 * Vercel calls this URL once a day by itself (see vercel.json → "crons").
 * Nobody presses a button. Two jobs:
 *   1. Owners whose stock is older than 24 h → "Please update today's stock".
 *   2. Customers whose shop is closed TOMORROW → "Ration shop closed tomorrow".
 * Each person gets the text in their own language.
 *
 * Security: Vercel sends "Authorization: Bearer <CRON_SECRET>". Anyone else
 * calling this URL gets 401, so strangers can't spam notifications.
 */
export const maxDuration = 60; // seconds (enough for thousands of pushes)

function isAuthorized(request: NextRequest): boolean {
  const expected = Buffer.from(`Bearer ${getCronSecret()}`);
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  // Constant-time compare: the time taken doesn't leak how much matched.
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: NextRequest) {
  // Always run at request time — never prerendered at build time.
  await connection();
  if (!isAuthorized(request)) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const tomorrow = format(addDays(parseISO(todayIST()), 1), "yyyy-MM-dd");

  const [owners, customers] = await Promise.all([
    admin.rpc("stale_stock_owners"),
    admin.rpc("holiday_tomorrow_audience", { p_date: tomorrow }),
  ]);
  if (owners.error) console.error("Cron: stale owners", owners.error.message);
  if (customers.error) {
    console.error("Cron: holiday audience", customers.error.message);
  }

  const [reminders, holidays] = await Promise.all([
    sendPush(
      (owners.data ?? []).map((o) => ({
        userId: o.user_id,
        payload: {
          ...staleStockText(o.shop_name)[langOf(o.preferred_language)],
          url: "/dashboard/stock",
          tag: `stale-stock-${o.shop_id}`,
        },
      })),
    ),
    sendPush(
      (customers.data ?? []).map((c) => ({
        userId: c.user_id,
        payload: {
          ...holidayTomorrowText(c.shop_name, c.reason)[
            langOf(c.preferred_language)
          ],
          url: "/home",
          tag: `holiday-${c.shop_id}-${tomorrow}`,
        },
      })),
    ),
  ]);

  const summary = { date: todayIST(), tomorrow, reminders, holidays };
  console.log("Cron daily", JSON.stringify(summary));
  return NextResponse.json(summary);
}
