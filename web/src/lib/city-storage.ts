import { LAST_CITY_STORAGE_KEY } from "./constants";

export type CityStore = Pick<Storage, "getItem" | "setItem">;

export function browserCityStore(): CityStore | null {
  try {
    return window.localStorage;
  } catch (error) {
    console.warn(error);
    return null;
  }
}

export function readLastCity(store: CityStore | null): string | null {
  if (store === null) {
    return null;
  }
  try {
    return store.getItem(LAST_CITY_STORAGE_KEY);
  } catch (error) {
    console.warn(error);
    return null;
  }
}

export function rememberCity(store: CityStore | null, slug: string): void {
  if (store === null) {
    return;
  }
  try {
    store.setItem(LAST_CITY_STORAGE_KEY, slug);
  } catch (error) {
    console.warn(error);
  }
}
