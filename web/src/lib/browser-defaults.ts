import { browserCityStore } from "./city-storage";
import { type LastReadingStore, lastReadingStore } from "./last-reading";

export async function browserFetch(input: string, init: RequestInit): Promise<Response> {
  return await globalThis.fetch(input, init);
}

export function defaultNow(): Date {
  return new Date();
}

export const defaultLastReadings: LastReadingStore = lastReadingStore(browserCityStore);
