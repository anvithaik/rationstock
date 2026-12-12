import { describe, expect, it } from "vitest";

import {
  COMPLAINT_MAX,
  TOLL_FREE_NUMBER,
  complaintSchema,
  helpContactsSchema,
  helpContactsToRow,
  helpLines,
  telHref,
} from "@/lib/validations/help";

const EMPTY = {
  dsoPhone: "",
  tsoPhone: "",
  inspectorPhone: "",
  complaintBookAvailable: false,
};

describe("helpContactsSchema", () => {
  it("accepts empty boxes", () => {
    expect(helpContactsSchema.safeParse(EMPTY).success).toBe(true);
  });

  it("accepts landline and mobile formats, trimmed", () => {
    const parsed = helpContactsSchema.parse({
      ...EMPTY,
      dsoPhone: " 0471 2731240 ",
      tsoPhone: "0471-273-1240",
      inspectorPhone: "9847012345",
    });
    expect(parsed.dsoPhone).toBe("0471 2731240");
  });

  it("rejects letters and too-short numbers", () => {
    expect(
      helpContactsSchema.safeParse({ ...EMPTY, tsoPhone: "abc123" }).success,
    ).toBe(false);
    expect(
      helpContactsSchema.safeParse({ ...EMPTY, inspectorPhone: "123" }).success,
    ).toBe(false);
  });

  it("names the wrong box in the error path", () => {
    const result = helpContactsSchema.safeParse({ ...EMPTY, dsoPhone: "x" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["dsoPhone"]);
  });
});

describe("helpContactsToRow", () => {
  it("stores empty boxes as null", () => {
    expect(
      helpContactsToRow({
        ...EMPTY,
        tsoPhone: "0471 2731240",
        complaintBookAvailable: true,
      }),
    ).toEqual({
      dso_phone: null,
      tso_phone: "0471 2731240",
      inspector_phone: null,
      complaint_book_available: true,
    });
  });
});

describe("helpLines", () => {
  const none = {
    dso_phone: null,
    tso_phone: null,
    inspector_phone: null,
    complaint_book_available: false,
  };

  it("always shows toll free 1967, even with nothing filled in", () => {
    const lines = helpLines(none);
    expect(lines).toHaveLength(1);
    expect(lines[0]?.phone).toBe(TOLL_FREE_NUMBER);
  });

  it("adds only the officers that are filled in, in board order", () => {
    const lines = helpLines({
      ...none,
      inspector_phone: "9847012345",
      dso_phone: "0471 2731240",
      tso_phone: "  ",
    });
    expect(lines.map((l) => l.labelEn)).toEqual([
      "Toll free (Civil Supplies)",
      "District Supply Officer",
      "Rationing Inspector",
    ]);
  });
});

describe("telHref", () => {
  it("dials digits only", () => {
    expect(telHref("0471 273-1240")).toBe("tel:04712731240");
    expect(telHref("1967")).toBe("tel:1967");
  });
});

describe("complaintSchema", () => {
  it("trims and accepts a normal complaint", () => {
    expect(
      complaintSchema.parse({ message: "  Kerosene not given today " }),
    ).toEqual({ message: "Kerosene not given today" });
  });

  it("rejects too short (after trimming) and too long", () => {
    expect(complaintSchema.safeParse({ message: "  bad  " }).success).toBe(
      false,
    );
    expect(
      complaintSchema.safeParse({ message: "x".repeat(COMPLAINT_MAX + 1) })
        .success,
    ).toBe(false);
  });
});
