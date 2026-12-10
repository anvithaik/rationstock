"use client";

import { useCallback, useState } from "react";

export type LatLng = { lat: number; lng: number };

type LocationState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string };

/** ~11 cm precision is plenty; keeps stored numbers short. */
function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

function errorMessage(error: GeolocationPositionError): string {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return "Location permission was denied. Allow it in your browser settings, or tap the map instead.";
    case error.POSITION_UNAVAILABLE:
      return "Your location is not available right now. Tap the map instead.";
    case error.TIMEOUT:
      return "Finding your location took too long. Try again, or tap the map.";
    default:
      return "Could not get your location.";
  }
}

/**
 * Wraps the browser Geolocation API ("Use my current location").
 * `locate()` resolves to the position, or null if it failed (the reason is
 * in `state`). Works only on https:// or localhost.
 */
export function useCurrentLocation() {
  const [state, setState] = useState<LocationState>({ status: "idle" });

  const locate = useCallback(
    () =>
      new Promise<LatLng | null>((resolve) => {
        if (!("geolocation" in navigator)) {
          setState({
            status: "error",
            message: "This browser can't share your location.",
          });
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
            setState({ status: "error", message: errorMessage(error) });
            resolve(null);
          },
          { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
        );
      }),
    [],
  );

  return { state, locate };
}
