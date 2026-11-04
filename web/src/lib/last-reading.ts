import { isCalendarDate } from "./calendar-date";
import { findCity } from "./cities";
import type { CityStore } from "./city-storage";
import { LAST_READINGS_STORAGE_KEY, LEVEL_MAX_CM, LEVEL_MIN_CM } from "./constants";
import type { CityLevels } from "./types";
import { toUtcIso } from "./utc-instant";

export type LastReading = {
  centimeters: number;
  calendarDate: string;
  levels: CityLevels | null;
  observedAtUtc?: string;
};

export type LastReadingStore = {
  read: (slug: string) => LastReading | null;
  remember: (slug: string, reading: LastReading) => void;
};

export function lastReadingStore(storage: () => CityStore | null): LastReadingStore {
  return {
    read: (slug) => readLastReading(storage(), slug),
    remember: (slug, reading) => {
      rememberLastReading(storage(), slug, reading);
    },
  };
}

export function readLastReading(store: CityStore | null, slug: string): LastReading | null {
  return storedReadings(store).get(slug) ?? null;
}

export function rememberLastReading(
  store: CityStore | null,
  slug: string,
  reading: LastReading,
): void {
  if (store === null || findCity(slug) === null) {
    return;
  }
  const readings = storedReadings(store);
  readings.set(slug, reading);
  writeStoredReadings(store, readings);
}

function storedReadings(store: CityStore | null): Map<string, LastReading> {
  const readings = new Map<string, LastReading>();
  for (const [slug, value] of Object.entries(parseStoredObject(readRaw(store)))) {
    const reading = validReading(value);
    if (reading !== null && isCurrentFor(slug, reading)) {
      readings.set(slug, reading);
    }
  }
  return readings;
}

/** A reading saved under other thresholds would show levels the catalog no longer has. */
function isCurrentFor(slug: string, reading: LastReading): boolean {
  const city = findCity(slug);
  return city !== null && sameLevels(city.levels, reading.levels);
}

function sameLevels(catalog: CityLevels | null, stored: CityLevels | null): boolean {
  if (catalog === null || stored === null) {
    return catalog === stored;
  }
  return catalog.alertCm === stored.alertCm && catalog.evacuationCm === stored.evacuationCm;
}

function readRaw(store: CityStore | null): string | null {
  if (store === null) {
    return null;
  }
  try {
    return store.getItem(LAST_READINGS_STORAGE_KEY);
  } catch (error) {
    console.warn(error);
    return null;
  }
}

function parseStoredObject(raw: string | null): Record<string, unknown> {
  if (raw === null) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) ? parsed : {};
  } catch (error) {
    console.warn(error);
    return {};
  }
}

function validReading(value: unknown): LastReading | null {
  if (
    !isRecord(value) ||
    !isStoredCentimeters(value.centimeters) ||
    !isStoredDate(value.calendarDate) ||
    !isStoredLevels(value.levels)
  ) {
    return null;
  }
  return {
    centimeters: value.centimeters,
    calendarDate: value.calendarDate,
    levels: value.levels,
    observedAtUtc: storedObservedAtUtc(value.observedAtUtc),
  };
}

function storedObservedAtUtc(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  return toUtcIso(value) ?? undefined;
}

function isStoredCentimeters(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= LEVEL_MIN_CM &&
    value <= LEVEL_MAX_CM
  );
}

function isStoredDate(value: unknown): value is string {
  return typeof value === "string" && isCalendarDate(value);
}

function isStoredLevels(value: unknown): value is CityLevels | null {
  if (value === null) {
    return true;
  }
  return (
    isRecord(value) && typeof value.alertCm === "number" && typeof value.evacuationCm === "number"
  );
}

function writeStoredReadings(store: CityStore, readings: ReadonlyMap<string, LastReading>): void {
  try {
    store.setItem(LAST_READINGS_STORAGE_KEY, JSON.stringify(Object.fromEntries(readings)));
  } catch (error) {
    console.warn(error);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
