import { describe, expect, it } from "vitest";

import {
  matchKeralaDistrict,
  parseNominatim,
  planAutofill,
} from "@/lib/geo/nominatim";

/** A real Nominatim answer (Karunagappally, Kollam). */
const KARUNAGAPPALLY = {
  address: {
    neighbourhood: "Padanayarkulangara",
    quarter: "Puthentheruvu",
    suburb: "Puthiyakavu",
    town: "Karunagapally",
    county: "Karunagappally",
    state_district: "Kollam",
    state: "Kerala",
    postcode: "690539",
    country: "India",
    country_code: "in",
  },
};

describe("parseNominatim", () => {
  it("reads place, pincode and district", () => {
    expect(parseNominatim(KARUNAGAPPALLY)).toEqual({
      place: "Karunagapally",
      pincode: "690539",
      district: "Kollam",
    });
  });

  it("prefers the village, fixes '690 518', drops bad pincodes", () => {
    expect(
      parseNominatim({
        address: {
          village: "Chavara",
          town: "Karunagapally",
          postcode: "690 518",
          state: "Kerala",
          state_district: "Kollam district",
        },
      }),
    ).toEqual({ place: "Chavara", pincode: "690518", district: "Kollam" });
    expect(
      parseNominatim({ address: { postcode: "6905", state: "Kerala" } })
        .pincode,
    ).toBeNull();
  });

  it("no district outside Kerala; nothing for a broken answer", () => {
    expect(
      parseNominatim({
        address: {
          city: "Chennai",
          state: "Tamil Nadu",
          state_district: "Chennai",
        },
      }).district,
    ).toBeNull();
    expect(parseNominatim(null)).toEqual({
      place: null,
      pincode: null,
      district: null,
    });
    expect(parseNominatim({ error: "Unable to geocode" }).place).toBeNull();
  });
});

describe("matchKeralaDistrict", () => {
  it("matches names, 'district' suffix and old names", () => {
    expect(matchKeralaDistrict("ernakulam")).toBe("Ernakulam");
    expect(matchKeralaDistrict("Thrissur District")).toBe("Thrissur");
    expect(matchKeralaDistrict("Trivandrum")).toBe("Thiruvananthapuram");
    expect(matchKeralaDistrict("Calicut")).toBe("Kozhikode");
    expect(matchKeralaDistrict("Coimbatore")).toBeNull();
    expect(matchKeralaDistrict(undefined)).toBeNull();
  });
});

describe("planAutofill (decision: only empty fields)", () => {
  const found = {
    place: "Karunagapally",
    pincode: "690539",
    district: "Kollam",
  } as const;

  it("fills empty fields", () => {
    expect(
      planAutofill({ place: "", pincode: "", district: "" }, found),
    ).toEqual({ fill: { ...found }, suggest: {} });
  });

  it("never changes typed fields; suggests different values", () => {
    expect(
      planAutofill(
        { place: "Chavara", pincode: "690539", district: "" },
        found,
      ),
    ).toEqual({
      fill: { district: "Kollam" },
      suggest: { place: "Karunagapally" },
    });
  });

  it("same value (any case) is not suggested; missing values are skipped", () => {
    expect(
      planAutofill(
        { place: "karunagapally", pincode: "", district: "" },
        { place: "Karunagapally", pincode: null, district: null },
      ),
    ).toEqual({ fill: {}, suggest: {} });
  });
});
