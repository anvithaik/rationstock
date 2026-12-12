import { NextResponse, type NextRequest } from "next/server";

import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { pushUnsubscribeSchema } from "@/lib/validations/push";

/**
 * POST /api/push/unsubscribe   body: { endpoint }
 * Forgets this browser. Uses the normal (RLS) client, so a user can only
 * delete their OWN rows (policy "push_subscriptions_own").
 */
export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Please log in." }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = pushUnsubscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Invalid subscription." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", parsed.data.endpoint);

  if (error) {
    console.error("Removing push subscription failed", error.message);
    return NextResponse.json(
      { message: "Couldn't turn off notifications. Please try again." },
      { status: 500 },
    );
  }
  return NextResponse.json({ ok: true });
}
