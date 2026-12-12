import { NextResponse, type NextRequest } from "next/server";

import { getCurrentUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { pushSubscriptionSchema } from "@/lib/validations/push";

/**
 * POST /api/push/subscribe   body: PushSubscription.toJSON()
 * Saves "send this logged-in user's notifications to this browser".
 *
 * Why the admin client: `endpoint` is unique. If the same phone was used
 * before by ANOTHER account (shared family phone, logout → login), that old
 * row belongs to the other user, and RLS would block us from replacing it.
 * We first prove who the caller is (getCurrentUser), and the browser proves
 * it owns the endpoint by sending it — then the row moves to this user.
 */
export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Please log in." }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = pushSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Invalid subscription." },
      { status: 400 },
    );
  }

  const { endpoint, keys } = parsed.data;
  const { error } = await createAdminClient()
    .from("push_subscriptions")
    .upsert(
      {
        user_id: user.id,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        user_agent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
      },
      { onConflict: "endpoint" },
    );

  if (error) {
    console.error("Saving push subscription failed", error.message);
    return NextResponse.json(
      { message: "Couldn't turn on notifications. Please try again." },
      { status: 500 },
    );
  }
  return NextResponse.json({ ok: true });
}
