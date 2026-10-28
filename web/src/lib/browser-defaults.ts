export async function browserFetch(input: string, init: RequestInit): Promise<Response> {
  return await globalThis.fetch(input, init);
}

export function defaultNow(): Date {
  return new Date();
}
