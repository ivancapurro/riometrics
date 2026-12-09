import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { BlobError } from "@vercel/blob";
import { afterEach, describe, expect, test } from "vitest";
import { createVercelBlobStateStore } from "./blob-state-store.js";
import { AlertStateError, StateConflictError } from "./errors.js";
import type { TelegramAlertState } from "./types.js";

const SIGNAL = new AbortController().signal;
const BLOB_TOKEN = "vercel_blob_rw_teststore_secret";
const BLOB_URL = "https://teststore.private.blob.vercel-storage.com/telegram/alert-state.json";
const STATE: TelegramAlertState = {
  version: 1,
  latestReading: { calendarDate: "2026-10-28", centimeters: 774 },
  establishedTrend: null,
  pendingTrend: null,
  lastNotice: { kind: "state", calendarDate: "2026-10-28", centimeters: 774 },
  delivered: null,
};

type CapturedRequest = {
  method: string | undefined;
  url: string | undefined;
  headers: IncomingMessage["headers"];
};

type StubServer = {
  url: string;
  requests: CapturedRequest[];
  close: () => Promise<void>;
};

let activeServer: StubServer | null = null;
const originalApiUrl = process.env.VERCEL_BLOB_API_URL;

afterEach(async () => {
  if (originalApiUrl === undefined) {
    delete process.env.VERCEL_BLOB_API_URL;
  } else {
    process.env.VERCEL_BLOB_API_URL = originalApiUrl;
  }
  if (activeServer !== null) {
    await activeServer.close();
    activeServer = null;
  }
});

async function closeServer(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error !== undefined && error !== null) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

async function startStubBlobApi(
  respond: (req: IncomingMessage, res: ServerResponse) => void,
): Promise<StubServer> {
  const requests: CapturedRequest[] = [];
  const server = createServer((req, res) => {
    requests.push({ method: req.method, url: req.url, headers: { ...req.headers } });
    req.resume();
    req.on("end", () => {
      respond(req, res);
    });
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address() as AddressInfo;
  const stub: StubServer = {
    url: `http://127.0.0.1:${address.port}`,
    requests,
    close: async () => await closeServer(server),
  };
  activeServer = stub;
  process.env.VERCEL_BLOB_API_URL = stub.url;
  return stub;
}

function writeJson(res: ServerResponse, status: number, payload: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(payload));
}

function putSuccessPayload(etag: string) {
  return {
    url: BLOB_URL,
    downloadUrl: BLOB_URL,
    pathname: "telegram/alert-state.json",
    contentType: "application/json",
    contentDisposition: 'inline; filename="alert-state.json"',
    etag,
  };
}

describe("createVercelBlobStateStore wire contract with real @vercel/blob", () => {
  test("sends x-if-match and x-allow-overwrite=1 and maps HTTP 412 precondition_failed to StateConflictError without retries", async () => {
    const stub = await startStubBlobApi((_req, res) => {
      writeJson(res, 412, {
        error: { code: "precondition_failed", message: "Precondition failed" },
      });
    });
    const store = createVercelBlobStateStore(BLOB_TOKEN);

    await expect(
      store.save({ state: STATE, expectedVersion: "etag-1", signal: SIGNAL }),
    ).rejects.toBeInstanceOf(StateConflictError);

    expect(stub.requests).toHaveLength(1);
    expect(stub.requests[0]?.headers["x-if-match"]).toBe("etag-1");
    expect(stub.requests[0]?.headers["x-allow-overwrite"]).toBe("1");
    expect(stub.requests[0]?.headers["x-add-random-suffix"]).toBe("0");
    expect(stub.requests[0]?.headers["x-vercel-blob-access"]).toBe("private");
  });

  test("sends x-allow-overwrite=0 without x-if-match on first write and rethrows HTTP 400 bad_request without retries", async () => {
    const stub = await startStubBlobApi((_req, res) => {
      writeJson(res, 400, {
        error: { code: "bad_request", message: "This blob already exists" },
      });
    });
    const store = createVercelBlobStateStore(BLOB_TOKEN);

    await expect(
      store.save({ state: STATE, expectedVersion: null, signal: SIGNAL }),
    ).rejects.toBeInstanceOf(BlobError);

    expect(stub.requests).toHaveLength(1);
    expect(stub.requests[0]?.headers["x-if-match"]).toBeUndefined();
    expect(stub.requests[0]?.headers["x-allow-overwrite"]).toBe("0");
    expect(stub.requests[0]?.headers["x-add-random-suffix"]).toBe("0");
  });

  test("rejects an empty expectedVersion instead of sending an unconditional overwrite without x-if-match", async () => {
    const stub = await startStubBlobApi((_req, res) => {
      writeJson(res, 200, putSuccessPayload("etag-unconditional"));
    });
    const store = createVercelBlobStateStore(BLOB_TOKEN);

    await expect(
      store.save({ state: STATE, expectedVersion: "", signal: SIGNAL }),
    ).rejects.toBeInstanceOf(AlertStateError);

    expect(stub.requests).toHaveLength(0);
  });

  test("returns the updated etag on conditional overwrite success", async () => {
    const stub = await startStubBlobApi((_req, res) => {
      writeJson(res, 200, putSuccessPayload("etag-2"));
    });
    const store = createVercelBlobStateStore(BLOB_TOKEN);

    const nextVersion = await store.save({
      state: STATE,
      expectedVersion: "etag-1",
      signal: SIGNAL,
    });

    expect(nextVersion).toBe("etag-2");
    expect(stub.requests).toHaveLength(1);
    expect(stub.requests[0]?.headers["x-if-match"]).toBe("etag-1");
    expect(stub.requests[0]?.headers["x-allow-overwrite"]).toBe("1");
  });
});
