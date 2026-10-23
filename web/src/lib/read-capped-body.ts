import { InaBodyTooLargeError, InaPayloadError } from "./errors";
import { parseDigits } from "./parse-digits";

export async function readCappedBytes(response: Response, maxBytes: number): Promise<Uint8Array> {
  if (exceedsDeclaredLength(response, maxBytes)) {
    await discard(response);
    throw new InaBodyTooLargeError();
  }
  const reader = response.body?.getReader();
  if (reader === undefined) {
    return await readBuffered(response, maxBytes);
  }
  return await readStream(reader, maxBytes);
}

export function decodeUtf8(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch (error) {
    throw new InaPayloadError("INA response was not valid UTF-8", error);
  }
}

function exceedsDeclaredLength(response: Response, maxBytes: number): boolean {
  const declared = parseDigits(response.headers.get("content-length") ?? undefined);
  return declared !== null && declared > maxBytes;
}

async function discard(response: Response): Promise<void> {
  await response.body?.cancel();
}

async function readBuffered(response: Response, maxBytes: number): Promise<Uint8Array> {
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > maxBytes) {
    throw new InaBodyTooLargeError();
  }
  return bytes;
}

async function readStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  maxBytes: number,
): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const next = await reader.read();
    if (next.done || next.value === undefined) {
      return concatBytes(chunks, total);
    }
    total = await takeChunk(reader, chunks, next.value, total, maxBytes);
  }
}

async function takeChunk(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  chunks: Uint8Array[],
  chunk: Uint8Array,
  total: number,
  maxBytes: number,
): Promise<number> {
  const received = total + chunk.byteLength;
  if (received > maxBytes) {
    await reader.cancel();
    throw new InaBodyTooLargeError();
  }
  chunks.push(chunk);
  return received;
}

function concatBytes(chunks: readonly Uint8Array[], total: number): Uint8Array {
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}
