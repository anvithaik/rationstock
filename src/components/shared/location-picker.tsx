"use client";

import { LocateFixedIcon, Loader2Icon } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";

import { useT } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentLocation, type LatLng } from "@/hooks/use-current-location";

// Leaflet uses `window`, so the map is loaded in the browser only.
const LocationMap = dynamic(() => import("./location-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full rounded-lg" />,
});

/**
 * "Use current location" button + tap-on-map (Phase 3 Q1).
 * GPS is the quick way; the map works on laptops or when GPS is refused.
 */
export function LocationPicker({
  value,
  onChange,
  invalid,
}: {
  value: LatLng | null;
  onChange: (value: LatLng) => void;
  invalid?: boolean;
}) {
  const t = useT();
  const { state, locate } = useCurrentLocation();
  // Bumped after a GPS fix so the map moves to it.
  const [focusKey, setFocusKey] = useState(0);

  async function useGps() {
    const position = await locate();
    if (position) {
      onChange(position);
      setFocusKey((key) => key + 1);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        onClick={useGps}
        disabled={state.status === "loading"}
        aria-invalid={invalid}
      >
        {state.status === "loading" ? (
          <Loader2Icon className="animate-spin" aria-hidden />
        ) : (
          <LocateFixedIcon aria-hidden />
        )}
        {t("owner.picker.useCurrent")}
      </Button>
      {state.status === "error" && (
        <p className="text-sm text-destructive" role="alert">
          {state.message}
        </p>
      )}
      <p className="text-sm text-muted-foreground">{t("owner.picker.orTap")}</p>
      <LocationMap value={value} onChange={onChange} focusKey={focusKey} />
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {value
          ? t("owner.picker.selected", {
              lat: value.lat.toFixed(5),
              lng: value.lng.toFixed(5),
            })
          : t("owner.picker.none")}
      </p>
    </div>
  );
}
