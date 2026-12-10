// `cn()` merges Tailwind class names (used by shadcn/ui components).
// Time, format and distance helpers will live next to this file.
export { cn } from "cn";

/** ?q=a&q=b gives an array; we only use the first value. */
export function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}
