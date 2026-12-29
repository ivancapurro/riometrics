import { afterEach, describe, expect, test, vi } from "vitest";

import { memoryCityStore, requireCity } from "../test/builders";
import type { CityStore } from "./city-storage";
import { LAST_READINGS_STORAGE_KEY } from "./constants";
import { type LastReading, readLastReading, rememberLastReading } from "./last-reading";

const PASO = "paso-de-la-patria";
const GOYA = "goya";
const READING: LastReading = {
  centimeters: 777,
  calendarDate: "2026-10-22",
  levels: { alertCm: 650, evacuationCm: 700 },
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the last reading of each city", () => {
  test("a remembered reading is read back for that city only", () => {
    const store = memoryCityStore();

    rememberLastReading(store, PASO, READING);

    expect(readLastReading(store, PASO)).toEqual(READING);
    expect(readLastReading(store, GOYA)).toBeNull();
  });

  test("remembering another city keeps the first city's reading", () => {
    const store = memoryCityStore();
    rememberLastReading(store, PASO, READING);

    rememberLastReading(store, GOYA, {
      centimeters: 520,
      calendarDate: READING.calendarDate,
      levels: requireCity(GOYA).levels,
    });

    expect(readLastReading(store, PASO)).toEqual(READING);
    expect(readLastReading(store, GOYA)?.centimeters).toBe(520);
  });

  test("a flood of 16,33 m is remembered", () => {
    const store = memoryCityStore();

    rememberLastReading(store, PASO, { ...READING, centimeters: 1633 });

    expect(readLastReading(store, PASO)?.centimeters).toBe(1633);
  });

  test("a slug outside the catalog is never stored", () => {
    const store = memoryCityStore();

    rememberLastReading(store, "no-existe", READING);

    expect(store.getItem(LAST_READINGS_STORAGE_KEY)).toBeNull();
  });

  test("a reading saved under other thresholds is not read", () => {
    const store = memoryCityStore();

    rememberLastReading(store, PASO, { ...READING, levels: { alertCm: 999, evacuationCm: 1000 } });

    expect(readLastReading(store, PASO)).toBeNull();
  });

  test("no storage at all reads nothing and remembers nothing", () => {
    expect(readLastReading(null, PASO)).toBeNull();
    expect(() => rememberLastReading(null, PASO, READING)).not.toThrow();
  });

  test("a storage that throws on read is warned about and reads nothing", () => {
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    expect(readLastReading(throwingStore(), PASO)).toBeNull();
    expect(consoleWarn).toHaveBeenCalled();
  });

  test("a storage that throws on write does not stop the page", () => {
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    expect(() => rememberLastReading(throwingStore(), PASO, READING)).not.toThrow();
    expect(consoleWarn).toHaveBeenCalled();
  });
});

describe("stored values that are not a valid reading", () => {
  test.each([
    ["broken JSON", "{"],
    ["a JSON array", "[]"],
    ["centimeters as text", stored({ centimeters: "777" })],
    ["centimeters with a fraction", stored({ centimeters: 7.77 })],
    ["centimeters outside the range", stored({ centimeters: 2001 })],
    ["a date that is not a day", stored({ calendarDate: "2026-02-31" })],
    ["a date in another format", stored({ calendarDate: "22/10/2026" })],
    ["levels that are not numbers", stored({ levels: { alertCm: "650", evacuationCm: 700 } })],
    [
      "levels that are infinite",
      '{"paso-de-la-patria":{"centimeters":777,"calendarDate":"2026-10-22","levels":{"alertCm":1e400,"evacuationCm":700}}}',
    ],
    ["levels with no evacuation", stored({ levels: { alertCm: 650 } })],
  ])("%s is read as no reading", (_label, raw) => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);

    expect(readLastReading(storeWith(raw), PASO)).toBeNull();
  });
});

function stored(overrides: Record<string, unknown>): string {
  return JSON.stringify({ [PASO]: { ...READING, ...overrides } });
}

function storeWith(raw: string): CityStore {
  const store = memoryCityStore();
  store.setItem(LAST_READINGS_STORAGE_KEY, raw);
  return store;
}

function throwingStore(): CityStore {
  return {
    getItem: () => {
      throw new Error("storage is disabled");
    },
    setItem: () => {
      throw new Error("quota exceeded");
    },
  };
}
