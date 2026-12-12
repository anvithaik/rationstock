import { describe, expect, it } from "vitest";

import { scaledSize } from "@/lib/utils/image";
import {
  isShopPhotoPath,
  newShopPhotoPath,
  storagePathFromPublicUrl,
} from "@/lib/utils/storage";
import { formatTime12h } from "@/lib/utils/time";
import { customerOnboardingSchema } from "@/lib/validations/customer";
import {
  shopFormSchema,
  shopSaveErrorMessage,
  shopToFormInput,
  toShopDetails,
  type ShopFormInput,
} from "@/lib/validations/shop";
import type { Database } from "@/types/database";

type ShopRow = Database["public"]["Tables"]["shops"]["Row"];

const validShop: ShopFormInput = {
  shopName: "Sree Krishna Ration Store",
  ownerName: "Ravi Kumar",
  ardNumber: "ard 1647001",
  mobile: "9876543210",
  phone: "",
  address: "",
  place: "Kakkanad",
  taluk: "",
  district: "Ernakulam",
  pincode: "682030",
  lat: 10.0159,
  lng: 76.3419,
  openingTime: "08:00",
  closingTime: "19:00",
  lunchStart: "13:00",
  lunchEnd: "15:00",
  weeklyOff: [0],
  declaration: true,
};

/** Field names that failed validation. */
function failingFields(input: Partial<ShopFormInput>): string[] {
  const result = shopFormSchema.safeParse({ ...validShop, ...input });
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join("."));
}

describe("shop registration form", () => {
  it("accepts a complete, valid form", () => {
    expect(failingFields({})).toEqual([]);
  });

  it.each([
    ["12345", "too short"],
    ["5876543210", "starts with 5"],
    ["98765 43210", "has a space"],
    ["98765432100", "11 digits"],
  ])("rejects mobile %s (%s)", (mobile) => {
    expect(failingFields({ mobile })).toContain("mobile");
  });

  it("requires the ARD number and allows only simple characters", () => {
    expect(failingFields({ ardNumber: "  " })).toContain("ardNumber");
    expect(failingFields({ ardNumber: "ARD#12" })).toContain("ardNumber");
    expect(failingFields({ ardNumber: "ARD/12-B" })).toEqual([]);
  });

  it("rejects a district outside Kerala", () => {
    expect(
      failingFields({ district: "Chennai" as ShopFormInput["district"] }),
    ).toContain("district");
  });

  it("checks the optional pincode only when filled", () => {
    expect(failingFields({ pincode: "" })).toEqual([]);
    expect(failingFields({ pincode: "012345" })).toContain("pincode");
  });

  it("requires a location", () => {
    expect(failingFields({ lat: undefined as unknown as number })).toContain(
      "lat",
    );
  });

  it("requires closing time after opening time", () => {
    expect(
      failingFields({ openingTime: "19:00", closingTime: "08:00" }),
    ).toContain("closingTime");
  });

  it("needs both lunch times or neither", () => {
    expect(failingFields({ lunchStart: "", lunchEnd: "" })).toEqual([]);
    expect(failingFields({ lunchEnd: "" })).toContain("lunchEnd");
  });

  it("keeps the lunch break inside opening hours", () => {
    expect(failingFields({ lunchStart: "07:00", lunchEnd: "09:00" })).toContain(
      "lunchStart",
    );
    expect(failingFields({ lunchStart: "14:00", lunchEnd: "13:00" })).toContain(
      "lunchEnd",
    );
  });

  it("requires the declaration", () => {
    expect(failingFields({ declaration: false })).toContain("declaration");
  });
});

describe("toShopDetails (form -> database)", () => {
  it("uppercases the ARD number, turns empty text into null, sorts off days", () => {
    const parsed = shopFormSchema.parse({ ...validShop, weeklyOff: [6, 0, 6] });
    const row = toShopDetails(parsed);
    expect(row.ard_number).toBe("ARD 1647001");
    expect(row.phone).toBeNull();
    expect(row.address).toBeNull();
    expect(row.pincode).toBe("682030");
    expect(row.weekly_off).toEqual([0, 6]);
  });

  it("round-trips through shopToFormInput (for Edit and resubmit)", () => {
    const details = toShopDetails(shopFormSchema.parse(validShop));
    const savedShop: ShopRow = {
      id: "3f1c2a9e-1b2c-4d5e-8f90-123456789abc",
      owner_id: "0a1b2c3d-1b2c-4d5e-8f90-123456789abc",
      shop_name: details.shop_name,
      owner_name: details.owner_name,
      ard_number: details.ard_number,
      mobile: details.mobile,
      phone: null,
      address: null,
      place: details.place,
      taluk: null,
      district: details.district,
      pincode: details.pincode ?? null,
      lat: details.lat,
      lng: details.lng,
      // Postgres returns `time` columns with seconds.
      opening_time: "08:00:00",
      closing_time: "19:00:00",
      lunch_break_start: "13:00:00",
      lunch_break_end: "15:00:00",
      weekly_off: [0],
      photo_url: null,
      status: "rejected",
      rejection_reason: "Wrong ARD number",
      suspension_reason: null,
      special_distribution_note: null,
      dso_phone: null,
      tso_phone: null,
      inspector_phone: null,
      complaint_book_available: false,
      approved_by: null,
      approved_at: null,
      created_at: "2026-12-10T00:00:00Z",
      updated_at: "2026-12-10T00:00:00Z",
    };

    const form = shopToFormInput(savedShop);
    expect(form.openingTime).toBe("08:00");
    expect(form.lunchEnd).toBe("15:00");
    expect(form.declaration).toBe(false); // must be ticked again
    expect(
      shopFormSchema.safeParse({ ...form, declaration: true }).success,
    ).toBe(true);
  });
});

describe("shopSaveErrorMessage", () => {
  it("explains a duplicate ARD number on the ARD field", () => {
    expect(
      shopSaveErrorMessage({
        code: "23505",
        message:
          'duplicate key value violates unique constraint "shops_ard_number_key"',
      }),
    ).toEqual({
      field: "ardNumber",
      message: "This ARD number is already registered.",
    });
  });

  it("explains a second shop by the same owner", () => {
    expect(
      shopSaveErrorMessage({
        code: "23505",
        message:
          'duplicate key value violates unique constraint "shops_owner_id_key"',
      }).message,
    ).toBe("You have already registered a shop.");
  });
});

describe("customer onboarding form", () => {
  const valid = {
    cardType: "PHH",
    district: "Thrissur",
    place: "Chalakudy",
    phone: "",
    lat: null,
    lng: null,
    preferredLanguage: "ml",
  } as const;

  it("accepts a valid form without location or phone", () => {
    expect(customerOnboardingSchema.safeParse(valid).success).toBe(true);
  });

  it("requires a card type", () => {
    expect(
      customerOnboardingSchema.safeParse({ ...valid, cardType: undefined })
        .success,
    ).toBe(false);
  });

  it("rejects half a location", () => {
    expect(
      customerOnboardingSchema.safeParse({ ...valid, lat: 10.5 }).success,
    ).toBe(false);
  });

  it("checks the optional phone only when filled", () => {
    expect(
      customerOnboardingSchema.safeParse({ ...valid, phone: "123" }).success,
    ).toBe(false);
  });
});

describe("formatTime12h", () => {
  it.each([
    ["00:00:00", "12:00 AM"],
    ["08:05", "8:05 AM"],
    ["12:00:00", "12:00 PM"],
    ["13:30:00", "1:30 PM"],
    ["23:59", "11:59 PM"],
    ["bad", "bad"],
  ])("%s -> %s", (input, output) => {
    expect(formatTime12h(input)).toBe(output);
  });
});

describe("scaledSize (photo compression)", () => {
  it("shrinks wide photos to 1200px, keeping the shape", () => {
    expect(scaledSize(4000, 3000, 1200)).toEqual({ width: 1200, height: 900 });
  });
  it("never enlarges small photos", () => {
    expect(scaledSize(800, 600, 1200)).toEqual({ width: 800, height: 600 });
  });
});

describe("storage paths", () => {
  const shopId = "3f1c2a9e-1b2c-4d5e-8f90-123456789abc";

  it("reads the path from a public URL", () => {
    expect(
      storagePathFromPublicUrl(
        `https://abc.supabase.co/storage/v1/object/public/shop-photos/${shopId}/photo-1733800000000.webp`,
        "shop-photos",
      ),
    ).toBe(`${shopId}/photo-1733800000000.webp`);
    expect(
      storagePathFromPublicUrl("https://example.com/x.png", "shop-photos"),
    ).toBeNull();
  });

  it("accepts the names the upload creates", () => {
    expect(isShopPhotoPath(newShopPhotoPath(shopId, "webp"), shopId)).toBe(
      true,
    );
    expect(isShopPhotoPath(newShopPhotoPath(shopId, "jpg"), shopId)).toBe(true);
  });

  it("accepts only this shop's own photo names", () => {
    expect(isShopPhotoPath(`${shopId}/photo-1733800000000.webp`, shopId)).toBe(
      true,
    );
    expect(isShopPhotoPath(`other-shop/photo-1733800000000.webp`, shopId)).toBe(
      false,
    );
    expect(isShopPhotoPath(`${shopId}/../x/photo-1.webp`, shopId)).toBe(false);
    expect(isShopPhotoPath(`${shopId}/photo-1733800000000.exe`, shopId)).toBe(
      false,
    );
  });
});
