"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { LatLng } from "@/hooks/use-current-location";
import type { FoundAddress } from "@/lib/geo/nominatim";

export type GeocodeState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; found: FoundAddress }
  | { status: "error"; message: string };

/**
 * Asks OUR server (/api/geocode/reverse) for the place name of a spot.
 * - waits 700 ms after the last map tap (debounce), so tapping around
 *   doesn't send a request per tap (OpenStreetMap allows 1 per second);
 * - cancels the previous request when a newer spot is picked (AbortController).
 */
export function useReverseGeocode(onFound: (found: FoundAddress) => void) {
  const [state, setState] = useState<GeocodeState>({ status: "idle" });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const request = useRef<AbortController | null>(null);
  const onFoundRef = useRef(onFound);

  useEffect(() => {
    onFoundRef.current = onFound;
  }, [onFound]);

  // Clean up when the form closes.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      request.current?.abort();
    },
    [],
  );

  const lookup = useCallback((position: LatLng) => {
    if (timer.current) clearTimeout(timer.current);
    request.current?.abort();
    setState({ status: "loading" });

    timer.current = setTimeout(async () => {
      const controller = new AbortController();
      request.current = controller;
      try {
        const params = new URLSearchParams({
          lat: String(position.lat),
          lng: String(position.lng),
        });
        const response = await fetch(`/api/geocode/reverse?${params}`, {
          signal: controller.signal,
        });
        const body = (await response.json()) as FoundAddress & {
          message?: string;
        };
        if (!response.ok) {
          setState({
            status: "error",
            message: body.message ?? "Couldn't find the place name.",
          });
          return;
        }
        setState({ status: "done", found: body });
        onFoundRef.current(body);
      } catch (error) {
        if (controller.signal.aborted) return; // a newer spot was picked
        console.error(error);
        setState({
          status: "error",
          message: "Couldn't find the place name. Please type it.",
        });
      }
    }, 700);
  }, []);

  return { state, lookup };
}
