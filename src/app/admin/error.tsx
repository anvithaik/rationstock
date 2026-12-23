"use client";

import { ErrorView } from "@/components/shared/error-view";

/**
 * Errors in the Super Admin panel (always English: fixed provider).
 * Phase 11C: each part of the app has its own error boundary, so the
 * header and menu stay and only this area shows the error.
 */
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <ErrorView error={error} retry={retry} homeHref="/admin" />;
}
