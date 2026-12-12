import { describe, expect, it } from "vitest";

import { isOffline } from "@/lib/offline/network";
import {
  SNAPSHOT_KEY,
  clearSnapshot,
  loadSnapshot,
  parseSnapshot,
  saveSnapshot,
  type OfflineSnapshot,
} from "@/lib/offline/snapshot";
import { installMode, isIosDevice } from "@/lib/pwa/install-mode";

/** A fake localStorage. */
function memoryStore() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

const SNAPSHOT: Omit<OfflineSnapshot, "version"> = {
  savedAt: "2026-12-12T10:30:00.000Z",
  shopName: "ARD 123 Ration Shop",
  myCard: "PHH",
  language: "ml",
  items: [{ id: "rice", name_en: "Rice", name_ml: "അരി" }],
  cells: [
    {
      id: "s1",
      item_id: "rice",
      card_type: "PHH",
      quantity: 120.5,
      unit: "kg",
      status: "available",
      expected_date: null,
      updated_at: "2026-12-12T09:00:00+00:00",
    },
  ],
};

describe("offline snapshot", () => {
  it("saves and loads the same stock back", () => {
    const store = memoryStore();
    saveSnapshot(SNAPSHOT, store);
    expect(store.data.has(SNAPSHOT_KEY)).toBe(true);
    expect(loadSnapshot(store)).toEqual({ version: 1, ...SNAPSHOT });
  });

  it("clear removes it (logout)", () => {
    const store = memoryStore();
    saveSnapshot(SNAPSHOT, store);
    clearSnapshot(store);
    expect(loadSnapshot(store)).toBeNull();
  });

  it("returns null when nothing is saved", () => {
    expect(loadSnapshot(memoryStore())).toBeNull();
    expect(parseSnapshot(null)).toBeNull();
  });

  it("ignores broken or tampered data instead of crashing", () => {
    expect(parseSnapshot("not json")).toBeNull();
    expect(parseSnapshot("{}")).toBeNull();
    expect(
      parseSnapshot(JSON.stringify({ version: 1, ...SNAPSHOT, myCard: "XYZ" })),
    ).toBeNull();
    const badStatus = {
      ...SNAPSHOT,
      cells: [{ ...SNAPSHOT.cells[0], status: "maybe" }],
    };
    expect(parseSnapshot(JSON.stringify({ version: 1, ...badStatus }))).toBe(
      null,
    );
  });

  it("ignores a snapshot from another app version", () => {
    expect(
      parseSnapshot(JSON.stringify({ ...SNAPSHOT, version: 2 })),
    ).toBeNull();
  });

  it("does nothing (no crash) without storage, e.g. on the server", () => {
    expect(() => saveSnapshot(SNAPSHOT, null)).not.toThrow();
    expect(loadSnapshot(null)).toBeNull();
    expect(() => clearSnapshot(null)).not.toThrow();
  });

  it("a full or blocked storage never breaks the page", () => {
    const store = {
      ...memoryStore(),
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(() => saveSnapshot(SNAPSHOT, store)).not.toThrow();
  });
});

describe("isOffline", () => {
  it("is false where there is no navigator (server)", () => {
    expect(isOffline()).toBe(false);
  });
});

describe("installMode", () => {
  const base = {
    standalone: false,
    installed: false,
    canPrompt: false,
    ios: false,
  };

  it("hides the button inside the installed app", () => {
    expect(installMode({ ...base, standalone: true, canPrompt: true })).toBe(
      "hidden",
    );
    expect(installMode({ ...base, standalone: true, ios: true })).toBe(
      "hidden",
    );
  });

  it("hides it right after installing", () => {
    expect(installMode({ ...base, installed: true, canPrompt: true })).toBe(
      "hidden",
    );
  });

  it("uses the browser popup when Chrome offers one", () => {
    expect(installMode({ ...base, canPrompt: true })).toBe("prompt");
  });

  it("shows the Share → Add to Home Screen steps on iPhone", () => {
    expect(installMode({ ...base, ios: true })).toBe("ios");
  });

  it("hides it where the browser can't install", () => {
    expect(installMode(base)).toBe("hidden");
  });
});

describe("isIosDevice", () => {
  it("detects iPhone and iPad", () => {
    expect(
      isIosDevice(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
        "iPhone",
        5,
      ),
    ).toBe(true);
    // iPadOS pretends to be a Mac, but has a touch screen.
    expect(
      isIosDevice(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
        "MacIntel",
        5,
      ),
    ).toBe(true);
  });

  it("does not treat Android or a real Mac as iOS", () => {
    expect(
      isIosDevice(
        "Mozilla/5.0 (Linux; Android 14; Pixel 8)",
        "Linux armv8l",
        5,
      ),
    ).toBe(false);
    expect(
      isIosDevice(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
        "MacIntel",
        0,
      ),
    ).toBe(false);
  });
});
