/**
 * What a server action returns to the form that called it.
 * (Kept outside the "use server" files, which may only export async functions.)
 */
export type ActionFailure = {
  ok: false;
  /** Shown in a toast / at the top of the form. */
  message: string;
  /** Optional: highlight one form field (e.g. "ardNumber"). */
  field?: string;
};

export type ActionResult<T = undefined> =
  | ([T] extends [undefined] ? { ok: true } : { ok: true; data: T })
  | ActionFailure;
