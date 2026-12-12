import { describe, expect, it } from "vitest";

import {
  homePathFor,
  redirectFor,
  ruleFor,
  type AuthContext,
  type ShopStatus,
  type UserRole,
} from "@/lib/auth/routing";

const customer: AuthContext = {
  role: "user",
  onboarded: true,
  hasCardType: true,
  shopStatus: null,
};
const newUser: AuthContext = {
  role: "user",
  onboarded: false,
  hasCardType: false,
  shopStatus: null,
};
/** Saved the customer form, but has not picked a shop yet. */
const choosingShop: AuthContext = {
  role: "user",
  onboarded: false,
  hasCardType: true,
  shopStatus: null,
};
const pendingOwner: AuthContext = {
  role: "user",
  onboarded: false,
  hasCardType: false,
  shopStatus: "pending",
};
const rejectedOwner: AuthContext = {
  role: "user",
  onboarded: false,
  hasCardType: false,
  shopStatus: "rejected",
};
const owner: AuthContext = {
  role: "shop_admin",
  onboarded: false,
  hasCardType: false,
  shopStatus: "approved",
};
const suspendedOwner: AuthContext = {
  role: "shop_admin",
  onboarded: false,
  hasCardType: false,
  shopStatus: "suspended",
};
const admin: AuthContext = {
  role: "super_admin",
  onboarded: false,
  hasCardType: false,
  shopStatus: null,
};

describe("ruleFor", () => {
  it.each([
    ["/", "landing"],
    ["/login", "guest"],
    ["/admin", "admin"],
    ["/admin/approvals", "admin"],
    ["/dashboard/stock", "shop"],
    ["/home", "customer"],
    ["/shop/123", "customer"],
    ["/profile", "customer"],
    ["/notifications", "customer"],
    ["/help", "customer"],
    ["/shops/select", "shop-select"],
    ["/onboarding/customer", "onboarding"],
    ["/register-shop", "signed-in"],
    ["/register-shop/status", "signed-in"],
    ["/auth/callback", "public"],
    ["/offline", "public"],
    ["/api/cron/daily", "public"],
    ["/administrator", "public"], // only "/admin" or "/admin/..." is admin
  ])("%s -> %s", (path, rule) => {
    expect(ruleFor(path)).toBe(rule);
  });
});

describe("homePathFor (where you land after login)", () => {
  it.each<[string, AuthContext, string]>([
    ["super admin", admin, "/admin"],
    ["approved owner", owner, "/dashboard"],
    ["suspended owner", suspendedOwner, "/register-shop/status"],
    ["pending owner", pendingOwner, "/register-shop/status"],
    ["rejected owner", rejectedOwner, "/register-shop/status"],
    ["new user", newUser, "/onboarding"],
    ["customer who has not picked a shop", choosingShop, "/shops/select"],
    ["onboarded customer", customer, "/home"],
  ])("%s", (_name, ctx, path) => {
    expect(homePathFor(ctx)).toBe(path);
  });
});

describe("redirectFor (route protection)", () => {
  it("sends visitors who are not logged in to /login", () => {
    expect(redirectFor("/home", null)).toBe("/login");
    expect(redirectFor("/admin", null)).toBe("/login");
    expect(redirectFor("/register-shop", null)).toBe("/login");
  });

  it("lets visitors see the landing page and login page", () => {
    expect(redirectFor("/", null)).toBeNull();
    expect(redirectFor("/login", null)).toBeNull();
  });

  it("sends logged-in users from / and /login to their own home", () => {
    expect(redirectFor("/", customer)).toBe("/home");
    expect(redirectFor("/login", owner)).toBe("/dashboard");
  });

  it("sends a wrong role to its own home", () => {
    expect(redirectFor("/admin", customer)).toBe("/home");
    expect(redirectFor("/dashboard", customer)).toBe("/home");
    expect(redirectFor("/home", owner)).toBe("/dashboard");
    expect(redirectFor("/dashboard", pendingOwner)).toBe(
      "/register-shop/status",
    );
    expect(redirectFor("/dashboard/stock", suspendedOwner)).toBe(
      "/register-shop/status",
    );
    expect(redirectFor("/home", newUser)).toBe("/onboarding");
  });

  it("allows the right role through", () => {
    expect(redirectFor("/admin/shops", admin)).toBeNull();
    expect(redirectFor("/dashboard", owner)).toBeNull();
    expect(redirectFor("/home", customer)).toBeNull();
    expect(redirectFor("/shops/select", newUser)).toBeNull(); // during onboarding
    expect(redirectFor("/onboarding", newUser)).toBeNull();
    expect(redirectFor("/register-shop", newUser)).toBeNull();
    // may go back and change the card type before picking a shop
    expect(redirectFor("/onboarding/customer", choosingShop)).toBeNull();
  });

  it("sends a customer who has not picked a shop to shop selection", () => {
    expect(redirectFor("/home", choosingShop)).toBe("/shops/select");
    expect(redirectFor("/login", choosingShop)).toBe("/shops/select");
  });

  it("does not show onboarding again after it is finished", () => {
    expect(redirectFor("/onboarding", customer)).toBe("/home");
    expect(redirectFor("/onboarding", pendingOwner)).toBe(
      "/register-shop/status",
    );
  });

  // Safety net: for EVERY possible user, their home page must be a page they
  // are allowed to open — otherwise the proxy would redirect forever.
  it("never creates a redirect loop", () => {
    const roles: UserRole[] = ["user", "shop_admin", "super_admin"];
    const statuses: (ShopStatus | null)[] = [
      null,
      "pending",
      "approved",
      "rejected",
      "suspended",
    ];
    for (const role of roles) {
      for (const onboarded of [true, false]) {
        for (const hasCardType of [true, false]) {
          for (const shopStatus of statuses) {
            const ctx: AuthContext = {
              role,
              onboarded,
              hasCardType,
              shopStatus,
            };
            const home = homePathFor(ctx);
            expect(redirectFor(home, ctx), JSON.stringify(ctx)).toBeNull();
          }
        }
      }
    }
  });
});
