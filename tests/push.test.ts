import { describe, expect, it } from "vitest";

import { chunk, isGoneSubscription, runWithLimit } from "@/lib/push/batch";
import { base64UrlToBytes } from "@/lib/push/client";
import {
  bilingualRecord,
  findArrivals,
  formatDayFor,
  groupArrivals,
  holidayText,
  holidayTomorrowText,
  langOf,
  staleStockText,
  stockArrivalText,
  type StockSnapshot,
} from "@/lib/push/messages";
import { parsePushPayload, safeInAppPath } from "@/lib/push/payload";
import {
  announcementSchema,
  notifyStockSchema,
} from "@/lib/validations/announcement";
import {
  bannerDays,
  bannerDetailsSchema,
  bannerState,
  bannerWindow,
} from "@/lib/validations/banner";
import { pushSubscriptionSchema } from "@/lib/validations/push";
import { isBannerPath, newBannerPath } from "@/lib/utils/storage";

const RICE = "11111111-1111-4111-8111-111111111111";
const SUGAR = "22222222-2222-4222-8222-222222222222";
const WHEAT = "33333333-3333-4333-8333-333333333333";
const SHOP = "44444444-4444-4444-8444-444444444444";

describe("push payload (shared by server and service worker)", () => {
  it("keeps a good payload", () => {
    expect(
      parsePushPayload({
        title: " Rice arrived ",
        body: "Come today",
        url: "/home",
        tag: "x",
      }),
    ).toEqual({
      title: "Rice arrived",
      body: "Come today",
      url: "/home",
      tag: "x",
    });
  });

  it("falls back to a generic message for junk", () => {
    expect(parsePushPayload(null)).toEqual({
      title: "RationStock",
      body: "You have a new update.",
      url: "/",
    });
    expect(parsePushPayload({ title: "", body: 5 }).title).toBe("RationStock");
  });

  it("never opens another website", () => {
    expect(safeInAppPath("/notifications")).toBe("/notifications");
    expect(safeInAppPath("https://evil.example")).toBe("/");
    expect(safeInAppPath("//evil.example")).toBe("/");
    expect(safeInAppPath("/\\evil.example")).toBe("/");
    expect(safeInAppPath(42)).toBe("/");
  });

  it("trims very long text", () => {
    const p = parsePushPayload({
      title: "t".repeat(500),
      body: "b".repeat(5000),
    });
    expect(p.title).toHaveLength(120);
    expect(p.body).toHaveLength(1000);
  });
});

describe("push batching helpers", () => {
  it("chunk splits a list", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 3)).toEqual([]);
  });

  it("runWithLimit runs every item, never more than `limit` at once", async () => {
    let running = 0;
    let peak = 0;
    const done: number[] = [];
    await runWithLimit([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, 5));
      done.push(n);
      running--;
    });
    expect(done.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(peak).toBeLessThanOrEqual(3);
  });

  it("404 and 410 mean the subscription is dead", () => {
    expect(isGoneSubscription(404)).toBe(true);
    expect(isGoneSubscription(410)).toBe(true);
    expect(isGoneSubscription(429)).toBe(false);
    expect(isGoneSubscription(undefined)).toBe(false);
  });

  it("decodes the base64url VAPID key into bytes", () => {
    expect([...base64UrlToBytes("AQID_-8")]).toEqual([1, 2, 3, 255, 239]);
  });
});

describe("auto notification texts (each person's language)", () => {
  it("langOf: only 'ml' is Malayalam", () => {
    expect(langOf("ml")).toBe("ml");
    expect(langOf("en")).toBe("en");
    expect(langOf(null)).toBe("en");
  });

  it("dates in both languages", () => {
    // 2026-12-12 is a Saturday.
    expect(formatDayFor("2026-12-12", "en")).toBe("12 Dec (Sat)");
    expect(formatDayFor("2026-12-12", "ml")).toBe("ഡിസംബർ 12 (ശനി)");
  });

  it("stock arrival lists the items", () => {
    const text = stockArrivalText("ARD 12", [
      { nameEn: "Rice", nameMl: "അരി" },
      { nameEn: "Wheat", nameMl: "ഗോതമ്പ്" },
      { nameEn: "Sugar", nameMl: "പഞ്ചസാര" },
    ]);
    expect(text.en.title).toBe("Stock arrived at ARD 12");
    expect(text.en.body).toMatch(/^Rice, Wheat and Sugar are now available/);
    expect(text.ml.body).toMatch(/^അരി, ഗോതമ്പ്, പഞ്ചസാര ഇപ്പോൾ ലഭ്യമാണ്/);
    expect(
      stockArrivalText("S", [{ nameEn: "Rice", nameMl: "അരി" }]).en.body,
    ).toMatch(/^Rice is now available/);
  });

  it("holiday texts include the reason when given", () => {
    const withReason = holidayText("ARD 12", "2026-12-12", "Onam");
    expect(withReason.en.title).toBe("ARD 12 closed on 12 Dec (Sat)");
    expect(withReason.en.body).toContain("Onam");
    expect(holidayText("ARD 12", "2026-12-12", null).ml.body).toBe(
      "ഈ ദിവസം കട തുറക്കില്ല.",
    );
    expect(holidayTomorrowText("ARD 12", "Audit").en.body).toBe(
      "ARD 12 is closed tomorrow (Audit). Plan your visit.",
    );
    expect(staleStockText("ARD 12").ml.title).toBe("ഇന്നത്തെ സ്റ്റോക്ക് അപ്ഡേറ്റ് ചെയ്യൂ");
  });

  it("long shop names never break the 120-character title limit", () => {
    const text = stockArrivalText("X".repeat(200), [
      { nameEn: "Rice", nameMl: "അരി" },
    ]);
    expect(text.en.title.length).toBeLessThanOrEqual(120);
    expect(text.ml.title.length).toBeLessThanOrEqual(120);
  });

  it("the stored record keeps both languages", () => {
    const record = bilingualRecord(holidayText("S", "2026-12-12", null));
    expect(record.title).toBe("S closed on 12 Dec (Sat)");
    expect(record.body).toContain("\n");
    expect(record.body).toContain("ഈ ദിവസം കട തുറക്കില്ല");
  });
});

describe("findArrivals: which items newly arrived in a save", () => {
  const row = (
    itemId: string,
    status: StockSnapshot["status"],
    quantity: number | null,
    cardType: StockSnapshot["cardType"] = "AAY",
  ): StockSnapshot => ({ itemId, cardType, status, quantity });

  it("out of stock / expected / no row → available = arrived", () => {
    expect(
      findArrivals(
        [row(RICE, "out_of_stock", 0), row(SUGAR, "expected", null)],
        [
          row(RICE, "available", 100),
          row(SUGAR, "low", 5),
          row(WHEAT, "available", 50),
        ],
      ),
    ).toEqual([
      { itemId: RICE, cardType: "AAY" },
      { itemId: SUGAR, cardType: "AAY" },
      { itemId: WHEAT, cardType: "AAY" },
    ]);
  });

  it("a higher quantity counts; same or lower does not", () => {
    expect(
      findArrivals(
        [row(RICE, "available", 100), row(SUGAR, "available", 50)],
        [row(RICE, "available", 150), row(SUGAR, "available", 50)],
      ),
    ).toEqual([{ itemId: RICE, cardType: "AAY" }]);
    expect(
      findArrivals([row(RICE, "available", 100)], [row(RICE, "low", 20)]),
    ).toEqual([]);
  });

  it("saving again without changes = nothing (no prompt)", () => {
    const same = [row(RICE, "available", 100), row(SUGAR, "out_of_stock", 0)];
    expect(findArrivals(same, same)).toEqual([]);
  });

  it("going out of stock or expected is never an arrival", () => {
    expect(
      findArrivals(
        [],
        [row(RICE, "out_of_stock", 0), row(SUGAR, "expected", null)],
      ),
    ).toEqual([]);
  });
});

describe("groupArrivals: each card hears only about its own items", () => {
  it("cards with the same items share one message", () => {
    const arrivals = [
      ...(["AAY", "PHH", "NPS", "NPNS"] as const).map((cardType) => ({
        itemId: RICE,
        cardType,
      })),
      { itemId: SUGAR, cardType: "AAY" as const },
    ];
    expect(groupArrivals(arrivals, [RICE, SUGAR])).toEqual([
      { cardTypes: ["AAY"], itemIds: [RICE, SUGAR] },
      { cardTypes: ["PHH", "NPS", "NPNS"], itemIds: [RICE] },
    ]);
  });

  it("keeps the shop's item order", () => {
    expect(
      groupArrivals(
        [
          { itemId: SUGAR, cardType: "PHH" },
          { itemId: RICE, cardType: "PHH" },
        ],
        [RICE, SUGAR],
      ),
    ).toEqual([{ cardTypes: ["PHH"], itemIds: [RICE, SUGAR] }]);
  });

  it("nothing arrived → no groups", () => {
    expect(groupArrivals([], [RICE])).toEqual([]);
  });
});

describe("announcement + push validation", () => {
  it("announcement form", () => {
    expect(
      announcementSchema.safeParse({
        title: "Kerosene on Monday",
        body: "Bring your card.",
        type: "general",
        cardTypes: [],
        sendPush: true,
      }).success,
    ).toBe(true);
    expect(
      announcementSchema.safeParse({
        title: "  ",
        body: "x",
        type: "general",
        cardTypes: [],
        sendPush: false,
      }).success,
    ).toBe(false);
    expect(
      announcementSchema.safeParse({
        title: "t",
        body: "x",
        type: "spam",
        cardTypes: [],
        sendPush: false,
      }).success,
    ).toBe(false);
  });

  it("notify-stock needs at least one group with items", () => {
    expect(
      notifyStockSchema.safeParse({ groups: [], custom: null }).success,
    ).toBe(false);
    expect(
      notifyStockSchema.safeParse({
        groups: [{ cardTypes: ["AAY"], itemIds: [RICE] }],
        custom: null,
      }).success,
    ).toBe(true);
  });

  it("push subscription must be an https endpoint with keys", () => {
    const good = {
      endpoint: "https://fcm.googleapis.com/fcm/send/abc",
      keys: { p256dh: "BNc...", auth: "xyz" },
    };
    expect(pushSubscriptionSchema.safeParse(good).success).toBe(true);
    expect(
      pushSubscriptionSchema.safeParse({ ...good, endpoint: "http://x.com/a" })
        .success,
    ).toBe(false);
    expect(
      pushSubscriptionSchema.safeParse({ endpoint: good.endpoint, keys: {} })
        .success,
    ).toBe(false);
  });
});

describe("banners", () => {
  it("file names must be inside the shop's own folder", () => {
    const path = newBannerPath(SHOP, "webp");
    expect(isBannerPath(path, SHOP)).toBe(true);
    expect(isBannerPath(`${RICE}/banner-1765400000000.webp`, SHOP)).toBe(false);
    expect(isBannerPath(`${SHOP}/../x/banner-1765400000000.webp`, SHOP)).toBe(
      false,
    );
    expect(isBannerPath(`${SHOP}/photo-1765400000000.webp`, SHOP)).toBe(false);
  });

  it("days (India time) ↔ database moments", () => {
    const window = bannerWindow("2026-12-12", "2026-12-20");
    expect(window.starts_at).toBe("2026-12-11T18:30:00.000Z"); // 12 Dec 00:00 IST
    expect(window.ends_at).toBe("2026-12-20T18:30:00.000Z"); // 21 Dec 00:00 IST
    expect(bannerDays(window.starts_at, window.ends_at)).toEqual({
      startDate: "2026-12-12",
      endDate: "2026-12-20",
    });
    expect(bannerWindow("2026-12-12", "").ends_at).toBeNull();
  });

  it("end date can't be before the start date", () => {
    const base = { title: "", linkText: "", isActive: true };
    expect(
      bannerDetailsSchema.safeParse({
        ...base,
        startDate: "2026-12-12",
        endDate: "2026-12-11",
      }).success,
    ).toBe(false);
    expect(
      bannerDetailsSchema.safeParse({
        ...base,
        startDate: "2026-12-12",
        endDate: "2026-12-12",
      }).success,
    ).toBe(true);
  });

  it("state: showing / scheduled / ended / off", () => {
    const now = new Date("2026-12-15T06:00:00Z");
    const b = (
      is_active: boolean,
      starts_at: string,
      ends_at: string | null,
    ) => ({
      is_active,
      starts_at,
      ends_at,
    });
    expect(bannerState(b(true, "2026-12-10T00:00:00Z", null), now)).toBe(
      "showing",
    );
    expect(bannerState(b(true, "2026-12-20T00:00:00Z", null), now)).toBe(
      "scheduled",
    );
    expect(
      bannerState(b(true, "2026-12-01T00:00:00Z", "2026-12-14T00:00:00Z"), now),
    ).toBe("ended");
    expect(bannerState(b(false, "2026-12-10T00:00:00Z", null), now)).toBe(
      "off",
    );
  });
});
