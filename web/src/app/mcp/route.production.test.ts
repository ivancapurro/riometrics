import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, expect, test } from "vitest";

import { RIVER_QUERIES } from "../../lib/river-queries";

const WEB_ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const NEXT_CLI = fileURLToPath(
  new URL("../../../node_modules/next/dist/bin/next", import.meta.url),
);
const START_TIMEOUT_MS = 30_000;
const RETRY_MS = 200;
const METHOD_NOT_ALLOWED = 405;

let site: ChildProcess;
let endpoint: string;

beforeAll(async () => {
  const port = await freePort();
  endpoint = `http://127.0.0.1:${port}/mcp`;
  site = spawn(process.execPath, [NEXT_CLI, "start", "--port", String(port)], {
    cwd: WEB_ROOT,
    stdio: "ignore",
  });
  await waitUntilUp();
}, START_TIMEOUT_MS);

afterAll(async () => {
  const exited = once(site, "exit");
  site.kill();
  await exited;
});

test("the production build serves the four tools over MCP", async () => {
  const response = await post({ method: "tools/list" });

  const body = await response.text();
  expect(response.status).toBe(200);
  for (const query of RIVER_QUERIES) {
    expect(body).toContain(`"name":"${query.name}"`);
  }
});

test("the production build checks the arguments of a call", async () => {
  const params = { name: "consultar_altura_actual", arguments: { ciudad: "atlantis" } };

  const response = await post({ method: "tools/call", params });

  expect(await response.text()).toContain('"isError":true');
});

test("the production build refuses GET", async () => {
  const response = await fetch(endpoint);

  expect(response.status).toBe(METHOD_NOT_ALLOWED);
});

async function post(message: { method: string; params?: object }): Promise<Response> {
  return await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, ...message }),
  });
}

async function waitUntilUp(): Promise<void> {
  while (!(await answers())) {
    await new Promise((resolve) => {
      setTimeout(resolve, RETRY_MS);
    });
  }
}

async function answers(): Promise<boolean> {
  try {
    await fetch(endpoint);
    return true;
  } catch {
    // Nobody listens on the port until Next is up; beforeAll sets the deadline.
    return false;
  }
}

async function freePort(): Promise<number> {
  const probe = createServer().listen(0);
  await once(probe, "listening");
  const address = probe.address();
  probe.close();
  await once(probe, "close");
  if (address === null || typeof address === "string") {
    throw new Error("Expected a TCP port");
  }
  return address.port;
}
