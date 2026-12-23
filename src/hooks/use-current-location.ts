"use client";

import { useCallback, useMemo, useState } from "react";

import { useT } from "@/components/i18n/language-provider";
import type { TKey } from "@/lib/i18n/translate";

export type LatLng = { lat: number; lng: number };

type LocationState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string };

/** Inside the hook the error is kept as a key, so a language switch re-translates it. */
type RawState =
  { status: "idle" } | { status: "loading" } | { status: "error"; key: TKey };

/** ~11 cm precision is plenty; keeps stored numbers short. */
function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

function errorKey(error: GeolocationPositionError): TKey {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return "location.denied";
    case error.POSITION_UNAVAILABLE:
      return "location.unavailable";
    case error.TIMEOUT:
      return "location.timeout";
    default:
      return "location.failed";
  }
}

/**
 * Wraps the browser Geolocation API ("Use my current location").
 * `locate()` resolves to the position, or null if it failed (the reason is
 * in `state`). Works only on https:// or localhost.
 */
export function useCurrentLocation() {
  const t = useT();
  const [raw, setState] = useState<RawState>({ status: "idle" });

  const locate = useCallback(
    () =>
      new Promise<LatLng | null>((resolve) => {
        if (!("geolocation" in navigator)) {
          setState({ status: "error", key: "location.unsupported" });
          resolve(null);
          return;
        }
        setState({ status: "loading" });
        navigator.geolocation.getCurrentPosition(
          (position) => {
            setState({ status: "idle" });
            resolve({
              lat: round6(position.coords.latitude),
              lng: round6(position.coords.longitude),
            });
          },
          (error) => {
            setState({ status: "error", key: errorKey(error) });
            resolve(null);
          },
          { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
        );
      }),
    [],
  );

  const state = useMemo<LocationState>(
    () =>
      raw.status === "error" ? { status: "error", message: t(raw.key) } : raw,
    [raw, t],
  );

  return { state, locate };
}
