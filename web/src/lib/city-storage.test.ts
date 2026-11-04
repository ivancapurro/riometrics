import { afterEach, describe, expect, test, vi } from "vitest";
import { type CityStore, readLastCity, rememberCity } from "./city-storage";
import { LAST_CITY_STORAGE_KEY } from "./constants";

const STORAGE_FAILURE = new DOMException("storage is disabled", "SecurityError");

function memoryStore(initial: Record<string, string> = {}): CityStore & {
  values: Map<string, string>;
} {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

function brokenStore(): CityStore {
  return {
    getItem: () => {
      throw STORAGE_FAILURE;
    },
    setItem: () => {
      throw STORAGE_FAILURE;
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("readLastCity", () => {
  test("reads the slug stored under the app's own key", () => {
    const store = memoryStore({ [LAST_CITY_STORAGE_KEY]: "goya" });

    expect(readLastCity(store)).toBe("goya");
  });

  test("has nothing to read without a store or without a value", () => {
    expect(readLastCity(null)).toBeNull();
    expect(readLastCity(memoryStore())).toBeNull();
  });

  test("a store that throws reads as nothing and logs a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    expect(readLastCity(brokenStore())).toBeNull();
    expect(warn).toHaveBeenCalledWith(STORAGE_FAILURE);
  });
});

describe("rememberCity", () => {
  test("stores the slug under the app's own key", () => {
    const store = memoryStore();

    rememberCity(store, "rosario");

    expect(store.values.get(LAST_CITY_STORAGE_KEY)).toBe("rosario");
  });

  test("without a store nothing is written and nothing fails", () => {
    expect(() => {
      rememberCity(null, "rosario");
    }).not.toThrow();
  });

  test("a store that throws does not break the page", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    expect(() => {
      rememberCity(brokenStore(), "rosario");
    }).not.toThrow();
    expect(warn).toHaveBeenCalledWith(STORAGE_FAILURE);
  });
});
