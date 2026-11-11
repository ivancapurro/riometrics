import { PREFECTURA_MAX_BYTES } from "./constants.js";
import { PrefecturaBodyTooLargeError } from "./errors.js";

async function readStreamWithinCap(
  stream: ReadableStream<Uint8Array>,
  maxBytes: number,
): Promise<Uint8Array[]> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel();
          throw new PrefecturaBodyTooLargeError(`Body stream exceeded limit of ${maxBytes} bytes`);
        }
        chunks.push(value);
      }
    }
    return chunks;
  } catch (error) {
    if (error instanceof PrefecturaBodyTooLargeError) {
      throw error;
    }
    try {
      await reader.cancel();
    } catch {
      // Stream cancellation error ignored
    }
    throw error;
  }
}

function mergeChunks(chunks: readonly Uint8Array[]): Uint8Array {
  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const combined = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

export async function readCappedBody(
  response: Response,
  maxBytes: number = PREFECTURA_MAX_BYTES,
): Promise<string> {
  const contentLengthHeader = response.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const declaredBytes = Number.parseInt(contentLengthHeader, 10);
    if (!Number.isNaN(declaredBytes) && declaredBytes > maxBytes) {
      if (response.body) {
        await response.body.cancel();
      }
      throw new PrefecturaBodyTooLargeError(
        `Content-Length ${declaredBytes} exceeds limit of ${maxBytes} bytes`,
      );
    }
  }

  if (!response.body) {
    return "";
  }

  const chunks = await readStreamWithinCap(response.body, maxBytes);
  const combined = mergeChunks(chunks);
  const decoder = new TextDecoder("utf-8", { fatal: true });
  return decoder.decode(combined);
}
