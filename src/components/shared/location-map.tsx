"use client";

import "leaflet/dist/leaflet.css";

import { useEffect } from "react";
import {
  CircleMarker,
  MapContainer,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";

import type { LatLng } from "@/hooks/use-current-location";

/**
 * Small OpenStreetMap map (Leaflet — free, no API key). Tap to place the pin.
 * Loaded only in the browser (see location-picker.tsx), because Leaflet
 * needs `window`.
 *
 * A CircleMarker is used instead of Leaflet's default marker, whose PNG icon
 * files don't load correctly with bundlers.
 */

const KERALA_CENTER: [number, number] = [10.5, 76.3];
const PIN_ZOOM = 17;

function TapToPlace({ onChange }: { onChange: (value: LatLng) => void }) {
  useMapEvents({
    click(event) {
      onChange({
        lat: Math.round(event.latlng.lat * 1e6) / 1e6,
        lng: Math.round(event.latlng.lng * 1e6) / 1e6,
      });
    },
  });
  return null;
}

/** Moves the map to the pin when `focusKey` changes (e.g. after GPS). */
function FollowPin({
  value,
  focusKey,
}: {
  value: LatLng | null;
  focusKey: number;
}) {
  const map = useMap();
  useEffect(() => {
    if (value && focusKey > 0) {
      map.setView([value.lat, value.lng], PIN_ZOOM);
    }
    // Only when focusKey changes: tapping the map must not re-zoom it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, map]);
  return null;
}

export default function LocationMap({
  value,
  onChange,
  focusKey,
}: {
  value: LatLng | null;
  onChange: (value: LatLng) => void;
  focusKey: number;
}) {
  return (
    // `isolate` keeps Leaflet's high z-index inside this box, so the map
    // never covers the sticky header or dropdowns.
    <div className="isolate overflow-hidden rounded-lg border">
      <MapContainer
        center={value ? [value.lat, value.lng] : KERALA_CENTER}
        zoom={value ? PIN_ZOOM : 7}
        scrollWheelZoom={false}
        className="h-64 w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <TapToPlace onChange={onChange} />
        <FollowPin value={value} focusKey={focusKey} />
        {value && (
          <CircleMarker
            center={[value.lat, value.lng]}
            radius={10}
            pathOptions={{
              color: "#d50032", // brand red
              fillColor: "#d50032",
              fillOpacity: 0.5,
            }}
          />
        )}
      </MapContainer>
    </div>
  );
}
