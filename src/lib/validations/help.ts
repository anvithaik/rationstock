import { z } from "zod";

/**
 * "Complaints & help" — the bottom of a ration shop board: whom to call
 * with a complaint, and whether the complaint book (പരാതി പുസ്തകം) is
 * available. Phone numbers only (decision): officers change, office
 * numbers stay.
 */

/** The state-wide toll-free number, the same for every shop. */
export const TOLL_FREE_NUMBER = "1967";

/** Same format as shops.phone: landline or mobile, digits/spaces/dashes. */
const PHONE_REGEX = /^[0-9][0-9 -]{5,14}$/;

const optionalPhone = z
  .string()
  .trim()
  .refine((v) => v === "" || PHONE_REGEX.test(v), {
    error: "Enter a valid phone number (digits, spaces or dashes)",
  });

export const helpContactsSchema = z.object({
  dsoPhone: optionalPhone,
  tsoPhone: optionalPhone,
  inspectorPhone: optionalPhone,
  complaintBookAvailable: z.boolean(),
});
export type HelpContactsInput = z.input<typeof helpContactsSchema>;

export type HelpContactsRow = {
  dso_phone: string | null;
  tso_phone: string | null;
  inspector_phone: string | null;
  complaint_book_available: boolean;
};

/** The officers, in board order. */
export const HELP_OFFICERS = [
  {
    key: "dsoPhone",
    column: "dso_phone",
    labelEn: "District Supply Officer",
    labelMl: "ജില്ലാ സപ്ലൈ ഓഫീസർ",
  },
  {
    key: "tsoPhone",
    column: "tso_phone",
    labelEn: "Taluk Supply Officer",
    labelMl: "താലൂക്ക് സപ്ലൈ ഓഫീസർ",
  },
  {
    key: "inspectorPhone",
    column: "inspector_phone",
    labelEn: "Rationing Inspector",
    labelMl: "റേഷനിംഗ് ഇൻസ്പെക്ടർ",
  },
] as const;

/** Form values -> shop columns (an empty box is stored as null). */
export function helpContactsToRow(
  values: z.output<typeof helpContactsSchema>,
): HelpContactsRow {
  return {
    dso_phone: values.dsoPhone || null,
    tso_phone: values.tsoPhone || null,
    inspector_phone: values.inspectorPhone || null,
    complaint_book_available: values.complaintBookAvailable,
  };
}

/** "0471 273-1240" -> "tel:04712731240" (phones dial digits only). */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^0-9+]/g, "")}`;
}

export type HelpLine = {
  labelEn: string;
  labelMl: string;
  phone: string;
};

/**
 * What the customer sees: toll free 1967 first (always), then each
 * officer the owner has filled in. Empty ones are left out.
 */
export function helpLines(shop: HelpContactsRow): HelpLine[] {
  const lines: HelpLine[] = [
    {
      labelEn: "Toll free (Civil Supplies)",
      labelMl: "ടോൾ ഫ്രീ",
      phone: TOLL_FREE_NUMBER,
    },
  ];
  for (const officer of HELP_OFFICERS) {
    const phone = shop[officer.column]?.trim();
    if (phone) {
      lines.push({ labelEn: officer.labelEn, labelMl: officer.labelMl, phone });
    }
  }
  return lines;
}

// ------------------------------------------------------------ complaints

/** A customer can write at most this many per shop per day (DB trigger). */
export const COMPLAINTS_PER_DAY = 3;
export const COMPLAINT_MAX = 500;

/** The app's complaint book: one free-text complaint about my shop. */
export const complaintSchema = z.object({
  message: z
    .string()
    .trim()
    .min(5, { error: "Write your complaint (at least 5 letters)" })
    .max(COMPLAINT_MAX, {
      error: `Keep it under ${COMPLAINT_MAX} characters`,
    }),
});
export type ComplaintInput = z.input<typeof complaintSchema>;
