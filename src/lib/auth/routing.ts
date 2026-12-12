import type { Database } from "@/types/database";

/**
 * Route protection rules — PURE functions (no database, no Next.js), so they
 * are easy to unit test (tests/auth-routing.test.ts) and to explain.
 * proxy.ts and the OAuth callback both use them.
 */

export type UserRole = Database["public"]["Enums"]["user_role"];
export type ShopStatus = Database["public"]["Enums"]["shop_status"];

/** What we need to know about the logged-in person to route them. */
export type AuthContext = {
  role: UserRole;
  onboarded: boolean;
  /** True once the customer onboarding form is saved (card type chosen). */
  hasCardType: boolean;
  /** Status of the shop this person OWNS, or null if they own none. */
  shopStatus: ShopStatus | null;
};

/** Which kind of protection a URL needs. */
export type RouteRule =
  | "public" //        anyone (callback, offline page, API routes check themselves)
  | "landing" //       "/": visitors see the landing page, users go to their home
  | "guest" //         "/login": only for people who are NOT logged in
  | "admin" //         super_admin only
  | "shop" //          shop_admin with an APPROVED shop
  | "customer" //      card holder who finished onboarding
  | "shop-select" //   card holder, during or after onboarding
  | "onboarding" //    card holder who has not finished onboarding
  | "signed-in"; //    anyone logged in (shop registration)

/** True if `pathname` is `base` or inside it ("/admin" matches "/admin/shops"). */
function isUnder(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

export function ruleFor(pathname: string): RouteRule {
  if (pathname === "/") return "landing";
  if (isUnder(pathname, "/login")) return "guest";
  if (isUnder(pathname, "/admin")) return "admin";
  if (isUnder(pathname, "/dashboard")) return "shop";
  if (isUnder(pathname, "/shops")) return "shop-select";
  if (
    isUnder(pathname, "/home") ||
    isUnder(pathname, "/shop") ||
    isUnder(pathname, "/profile") ||
    isUnder(pathname, "/notifications") ||
    isUnder(pathname, "/help")
  ) {
    return "customer";
  }
  if (isUnder(pathname, "/onboarding")) return "onboarding";
  if (isUnder(pathname, "/register-shop")) return "signed-in";
  return "public";
}

/**
 * The page each person should land on after login (or when they open a page
 * that is not for them). Order matters: the first matching line wins.
 */
export function homePathFor(ctx: AuthContext): string {
  if (ctx.role === "super_admin") return "/admin";

  if (ctx.role === "shop_admin") {
    // An approved owner works in the dashboard; a suspended one sees why (2A).
    return ctx.shopStatus === "approved"
      ? "/dashboard"
      : "/register-shop/status";
  }

  // role = user
  if (ctx.shopStatus !== null) return "/register-shop/status"; // pending/rejected owner (Phase 2 Q1)
  if (!ctx.onboarded) {
    // Form saved but no shop picked yet -> continue at shop selection (Phase 3 Q3).
    return ctx.hasCardType ? "/shops/select" : "/onboarding";
  }
  return "/home";
}

/** Is this person allowed to open a page with this rule? */
export function isAllowed(rule: RouteRule, ctx: AuthContext | null): boolean {
  switch (rule) {
    case "public":
    case "landing":
      return true;
    case "guest":
      return ctx === null;
    case "admin":
      return ctx?.role === "super_admin";
    case "shop":
      return ctx?.role === "shop_admin" && ctx.shopStatus === "approved";
    case "customer":
      return ctx?.role === "user" && ctx.onboarded;
    case "shop-select":
      return ctx?.role === "user";
    case "onboarding":
      return ctx?.role === "user" && !ctx.onboarded && ctx.shopStatus === null;
    case "signed-in":
      return ctx !== null;
  }
}

/**
 * The final decision for one request: null = let it through,
 * otherwise the path to redirect to.
 *  - not logged in on a protected page  -> /login
 *  - logged in on "/" or "/login"       -> their home (Phase 2 Q2)
 *  - logged in but wrong role           -> their home
 */
export function redirectFor(
  pathname: string,
  ctx: AuthContext | null,
): string | null {
  const rule = ruleFor(pathname);

  if (rule === "landing") return ctx ? homePathFor(ctx) : null;
  if (isAllowed(rule, ctx)) return null;
  if (ctx === null) return "/login";
  return homePathFor(ctx);
}
