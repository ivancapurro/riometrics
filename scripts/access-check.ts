/**
 * Reachability spike for the MVP hydrology sources.
 * Certificate verification stays enabled. Responses are logged, not stored.
 */
import { spawn } from "node:child_process";
import { appendFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Agent, fetch as undiciFetch } from "undici";

const USER_AGENT = "riometrics-access-check (github.com/ivancapurro/riometrics)";
const TIMEOUT_MS = 20_000;
const MAX_RETRIES = 2;
const RANGE_BYTES = 65_536;
const MAX_BODY_BYTES = 2_000_000;
const OPENSSL_TIMEOUT_MS = 10_000;
const OPENSSL_CA_CHILD_TIMEOUT_MS = 25_000;

type SourceKind =
  | "prefectura-current"
  | "prefectura-history"
  | "ina-forecast"
  | "ina-daily"
  | "ons"
  | "eby";

type SourceSpec = {
  name: string;
  url: string;
  kind: SourceKind;
  range: boolean;
  failsJobWhenUnreachable: boolean;
  seriesId?: number;
};

type FetchOk = {
  kind: "ok";
  status: number;
  contentType: string | null;
  contentLength: string | null;
  contentRange: string | null;
  body: Buffer;
  truncated: boolean;
};

type FetchErr = {
  kind: "error";
  code: string;
  message: string;
  tls: boolean;
};

type FetchOnce = FetchOk | FetchErr;

type AttemptOk = FetchOk & { elapsedMs: number; viaOpensslCa: boolean };
type AttemptErr = FetchErr & { elapsedMs: number };
type Attempt = AttemptOk | AttemptErr;

type SourceResult = {
  name: string;
  url: string;
  reachable: boolean;
  httpStatus: number | null;
  tls: string;
  contentType: string | null;
  size: number | null;
  elapsedMs: number;
  parsed: string;
  failsJobWhenUnreachable: boolean;
};

const opensslLoggedHosts = new Set<string>();
const dispatcher = new Agent({
  // Stay above AbortSignal so the 20s request timeout is the one that fires.
  connectTimeout: TIMEOUT_MS + 5_000,
  headersTimeout: TIMEOUT_MS + 5_000,
  bodyTimeout: TIMEOUT_MS + 5_000,
});
let dispatcherClosed = false;

async function closeDispatcher(): Promise<void> {
  if (dispatcherClosed) return;
  dispatcherClosed = true;
  await dispatcher.close();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function formatUtcDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function utcDay(offsetDays: number, now: Date): string {
  const date = new Date(now.getTime());
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return formatUtcDate(date);
}

function decodeUtf8(body: Buffer): string {
  const text = body.toString("utf8");
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function decodeHtml(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_match, digits: string) => String.fromCharCode(Number(digits)));
}

function stripTags(html: string): string {
  return decodeHtml(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function isTlsCode(code: string): boolean {
  return /^(ERR_SSL_|ERR_TLS_|CERT_|UNABLE_TO_|DEPTH_ZERO|SELF_SIGNED|ERR_OSSL_)/.test(code);
}

function detailsFromUnknown(err: unknown): { code: string; message: string; tls: boolean } {
  const codes: string[] = [];
  const names: string[] = [];
  const messages: string[] = [];
  const seen = new Set<unknown>();
  let current: unknown = err;
  while (current !== undefined && current !== null && !seen.has(current)) {
    if (typeof current === "string") {
      messages.push(current);
      break;
    }
    if (typeof current !== "object") break;
    seen.add(current);
    const record = current as { code?: unknown; message?: unknown; name?: unknown; cause?: unknown };
    if (typeof record.name === "string" && record.name.length > 0) names.push(record.name);
    if (typeof record.code === "string" && record.code.length > 0) codes.push(record.code);
    if (typeof record.message === "string" && record.message.length > 0) messages.push(record.message);
    current = record.cause;
  }

  const blob = `${codes.join(" ")} ${names.join(" ")} ${messages.join(" ")}`;
  const tls =
    names.includes("TimeoutError") ||
    codes.some((code) => isTlsCode(code) || code === "ECONNRESET" || code === "EPIPE" || code === "EPROTO" || code === "UND_ERR_SOCKET" || code === "UND_ERR_CONNECT_TIMEOUT") ||
    /tls|ssl|certificate|handshake|issuer certificate|unexpected eof|socket hang up/i.test(blob);

  const code =
    codes.find((item) => isTlsCode(item)) ??
    codes[0] ??
    names.find((name) => name === "TimeoutError" || name === "AbortError") ??
    names[0] ??
    "ERR";
  const message = messages.at(-1) ?? "unknown error";
  return { code, message, tls };
}

async function readLimited(
  body: ReadableStream<Uint8Array> | null,
  limit: number,
): Promise<{ body: Buffer; truncated: boolean }> {
  const reader = body?.getReader();
  if (!reader) return { body: Buffer.alloc(0), truncated: false };
  const chunks: Uint8Array[] = [];
  let received = 0;
  let truncated = false;
  let finished = false;
  while (received < limit) {
    const { done, value } = await reader.read();
    if (done) {
      finished = true;
      break;
    }
    if (!value) continue;
    const room = limit - received;
    if (value.byteLength > room) {
      chunks.push(value.subarray(0, room));
      received += room;
      truncated = true;
      break;
    }
    chunks.push(value);
    received += value.byteLength;
  }
  if (!finished) await reader.cancel();
  return { body: Buffer.concat(chunks), truncated };
}

async function fetchOnce(url: string, range: boolean): Promise<FetchOnce> {
  const headers: Record<string, string> = { "user-agent": USER_AGENT };
  if (range) headers.range = `bytes=0-${RANGE_BYTES - 1}`;
  try {
    const response = await undiciFetch(url, {
      method: "GET",
      headers,
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      dispatcher,
    });
    const limited = await readLimited(response.body, range ? RANGE_BYTES : MAX_BODY_BYTES);
    return {
      kind: "ok",
      status: response.status,
      contentType: response.headers.get("content-type"),
      contentLength: response.headers.get("content-length"),
      contentRange: response.headers.get("content-range"),
      body: limited.body,
      truncated: limited.truncated,
    };
  } catch (err: unknown) {
    const details = detailsFromUnknown(err);
    return { kind: "error", code: details.code, message: details.message, tls: details.tls };
  }
}

function logOpensslOnce(host: string): Promise<void> {
  if (opensslLoggedHosts.has(host)) {
    console.log(`openssl s_client already logged for ${host}`);
    return Promise.resolve();
  }
  opensslLoggedHosts.add(host);
  console.log(`openssl s_client -connect ${host}:443 -servername ${host}`);
  return new Promise((resolve) => {
    // stdbuf line-buffers OpenSSL. Without it, a hung handshake yields no lines.
    const child = spawn(
      "stdbuf",
      ["-oL", "-eL", "openssl", "s_client", "-connect", `${host}:443`, "-servername", host],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    let combined = "";
    const append = (chunk: Buffer): void => {
      if (combined.length >= 65_536) return;
      combined += chunk.toString("utf8");
    };
    child.stdout.on("data", append);
    child.stderr.on("data", append);
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
    }, OPENSSL_TIMEOUT_MS);
    let settled = false;
    const finish = (code: number | null, startError: string | null): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (startError) {
        console.log(`openssl s_client failed to start: ${startError}`);
      } else {
        const lines = combined.split(/\r?\n/).slice(0, 40);
        console.log(lines.join("\n"));
        console.log(`openssl s_client exit=${code ?? "null"}`);
      }
      resolve();
    };
    child.on("error", (err: Error) => {
      finish(null, err.message);
    });
    child.on("close", (code) => {
      finish(code, null);
    });
  });
}

function fetchWithOpensslCa(url: string, range: boolean): Promise<FetchOnce> {
  const scriptPath = fileURLToPath(import.meta.url);
  return new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      [
        "--use-openssl-ca",
        "--experimental-strip-types",
        "--no-warnings",
        scriptPath,
        "--openssl-ca-fetch",
        url,
        range ? "range" : "body",
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => {
      stdout.push(chunk);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr.push(chunk);
    });
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
    }, OPENSSL_CA_CHILD_TIMEOUT_MS);
    let settled = false;
    const finish = (result: FetchOnce): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const errText = Buffer.concat(stderr).toString("utf8").trim();
      if (errText.length > 0) console.error(errText);
      resolve(result);
    };
    child.on("error", (err: Error) => {
      const details = detailsFromUnknown(err);
      finish({ kind: "error", code: details.code, message: details.message, tls: details.tls });
    });
    child.on("close", () => {
      const text = Buffer.concat(stdout).toString("utf8").trim();
      try {
        finish(decodeChild(JSON.parse(text) as unknown));
      } catch {
        finish({
          kind: "error",
          code: "ERR_OPENSSL_CA_RETRY",
          message: text.slice(0, 300) || "empty --use-openssl-ca child output",
          tls: true,
        });
      }
    });
  });
}

function decodeChild(value: unknown): FetchOnce {
  const record = asRecord(value);
  if (!record) {
    return { kind: "error", code: "ERR_OPENSSL_CA_RETRY", message: "child returned invalid JSON", tls: true };
  }
  if (record.ok === true && typeof record.status === "number") {
    const bodyBase64 = typeof record.bodyBase64 === "string" ? record.bodyBase64 : "";
    return {
      kind: "ok",
      status: record.status,
      contentType: typeof record.contentType === "string" ? record.contentType : null,
      contentLength: typeof record.contentLength === "string" ? record.contentLength : null,
      contentRange: typeof record.contentRange === "string" ? record.contentRange : null,
      body: Buffer.from(bodyBase64, "base64"),
      truncated: record.truncated === true,
    };
  }
  return {
    kind: "error",
    code: typeof record.code === "string" ? record.code : "ERR_OPENSSL_CA_RETRY",
    message: typeof record.message === "string" ? record.message : "openssl-ca retry failed",
    tls: record.tls === true,
  };
}

async function fetchWithRetries(url: string, range: boolean): Promise<Attempt> {
  const started = Date.now();
  let lastError: FetchErr | null = null;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    if (attempt > 0) {
      const delayMs = 1000 * 2 ** (attempt - 1);
      console.log(`retry ${attempt}/${MAX_RETRIES} in ${delayMs}ms url=${url}`);
      await delay(delayMs);
    }
    const result = await fetchOnce(url, range);
    if (result.kind === "ok") {
      return { ...result, elapsedMs: Date.now() - started, viaOpensslCa: false };
    }
    lastError = result;
    console.log(`attempt ${attempt + 1} failed url=${url} code=${result.code} message=${result.message}`);
  }

  if (lastError?.tls) {
    await logOpensslOnce(new URL(url).hostname);
    console.log(`retry once with --use-openssl-ca url=${url}`);
    const retried = await fetchWithOpensslCa(url, range);
    if (retried.kind === "ok") {
      return { ...retried, elapsedMs: Date.now() - started, viaOpensslCa: true };
    }
    console.log(`openssl-ca retry failed url=${url} code=${retried.code} message=${retried.message}`);
    lastError = retried;
  }

  return {
    kind: "error",
    code: lastError?.code ?? "ERR",
    message: lastError?.message ?? "unknown error",
    tls: lastError?.tls ?? false,
    elapsedMs: Date.now() - started,
  };
}

function rowCells(row: string): { label: string; text: string }[] {
  const cells: { label: string; text: string }[] = [];
  const pattern = /<(td|th)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  for (const match of row.matchAll(pattern)) {
    const attrs = match[2] ?? "";
    const labelMatch = /data-label=["']([^"']*)["']/i.exec(attrs);
    cells.push({ label: labelMatch?.[1] ?? "", text: stripTags(match[3] ?? "") });
  }
  return cells;
}

function cellByLabel(cells: { label: string; text: string }[], label: RegExp): string | null {
  const found = cells.find((cell) => label.test(cell.label));
  return found ? found.text : null;
}

function parsePrefecturaCurrent(html: string): string {
  const rows = html.match(/<tr\b[\s\S]*?<\/tr>/gi) ?? [];
  for (const row of rows) {
    const cells = rowCells(row);
    const port = cells.find((cell) => cell.text.toUpperCase() === "PASO DE LA PATRIA");
    if (!port) continue;
    const reading =
      cellByLabel(cells, /ultimo\s*registro|ult\.?\s*registro/i) ?? (cells.length > 2 ? cells[2]?.text ?? null : null);
    const when = cellByLabel(cells, /fecha\s*hora/i) ?? (cells.length > 5 ? cells[5]?.text ?? null : null);
    const readingText = reading && reading.length > 0 ? reading : "missing";
    const whenText = when && when.length > 0 ? when : "missing";
    return `reading=${readingText}; datetime=${whenText}`;
  }
  return "PASO DE LA PATRIA row missing";
}

function parsePrefecturaHistory(html: string): string {
  const tables = html.match(/<table\b[\s\S]*?<\/table>/gi) ?? [];
  const counts = tables.map((table) => (table.match(/<tr\b/gi) ?? []).length);
  const count = counts.length > 0 ? Math.max(...counts) : (html.match(/<tr\b/gi) ?? []).length;
  return `table rows: ${count}`;
}

function countPronosticos(series: unknown): number {
  if (!Array.isArray(series)) return 0;
  let points = 0;
  for (const entry of series) {
    const record = asRecord(entry);
    if (record && Array.isArray(record.pronosticos)) points += record.pronosticos.length;
  }
  return points;
}

function issueDateOf(item: Record<string, unknown>): string {
  const corrida = asRecord(item.corrida);
  if (corrida && typeof corrida.forecast_date === "string") return corrida.forecast_date;
  if (typeof item.forecast_date === "string") return item.forecast_date;
  return "";
}

function parseInaForecast(body: string): string {
  let data: unknown;
  try {
    data = JSON.parse(body) as unknown;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "parse error";
    return `invalid JSON: ${message}`;
  }
  const items = Array.isArray(data) ? data : [data];
  const records = items.map(asRecord).filter((item): item is Record<string, unknown> => item !== null);
  const selected = records.find((item) => item.selected === true);
  const dated = records
    .map((item) => ({ item, issue: issueDateOf(item) }))
    .filter((entry) => entry.issue.length > 0)
    .sort((a, b) => (a.issue < b.issue ? 1 : a.issue > b.issue ? -1 : 0));
  const chosen = selected ?? dated[0]?.item ?? records[0] ?? null;
  if (!chosen) return "valid JSON; empty";
  const corrida = asRecord(chosen.corrida) ?? chosen;
  const issue = issueDateOf(chosen);
  const points = countPronosticos(corrida.series);
  return `issue=${issue.length > 0 ? issue : "missing"}; points=${points}`;
}

function parseInaDaily(body: string, seriesId: number): string {
  let data: unknown;
  try {
    data = JSON.parse(body) as unknown;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "parse error";
    return `invalid JSON: ${message}`;
  }
  if (Array.isArray(data)) {
    const first = asRecord(data[0]);
    const reported = first && typeof first.series_id === "number" ? first.series_id : null;
    const mismatch = reported !== null && reported !== seriesId ? `; series_id=${reported}` : "";
    return `count=${data.length}${mismatch}`;
  }
  const record = asRecord(data);
  if (record) {
    for (const key of ["observaciones", "data", "valores"]) {
      const value = record[key];
      if (Array.isArray(value)) return `count=${value.length}`;
    }
  }
  return "valid JSON; observation list missing";
}

function parseOns(body: Buffer, contentLength: string | null, contentRange: string | null): string {
  const text = body.toString("latin1");
  const rawLines = text.split(/\r?\n/);
  const endsWithNewline = text.endsWith("\n") || text.endsWith("\r");
  const lines = endsWithNewline ? rawLines.filter((line, index) => line.length > 0 || index === 0) : rawLines.slice(0, -1);
  const header = lines[0] ?? "";
  const columns = header.split(";").map((column) => column.trim());
  const columnIndex = columns.indexOf("nom_reservatorio");
  let itaipu = false;
  for (const line of lines.slice(1)) {
    if (line.trim().length === 0) continue;
    const fields = line.split(";");
    if (columnIndex >= 0 && fields.length > columnIndex && fields[columnIndex]?.trim().toUpperCase() === "ITAIPU") {
      itaipu = true;
      break;
    }
  }
  console.log(`ONS Content-Length=${contentLength ?? "-"}`);
  console.log(`ONS Content-Range=${contentRange ?? "-"}`);
  console.log(`ONS header=${header}`);
  return `nom_reservatorio=${columnIndex >= 0 ? "yes" : "no"}; ITAIPU row=${itaipu ? "yes" : "no"}`;
}

function parseBody(spec: SourceSpec, body: Buffer, contentLength: string | null, contentRange: string | null): string {
  switch (spec.kind) {
    case "prefectura-current":
      return parsePrefecturaCurrent(decodeUtf8(body));
    case "prefectura-history":
      return parsePrefecturaHistory(decodeUtf8(body));
    case "ina-forecast":
      return parseInaForecast(decodeUtf8(body));
    case "ina-daily":
      return parseInaDaily(decodeUtf8(body), spec.seriesId ?? 0);
    case "ons":
      return parseOns(body, contentLength, contentRange);
    case "eby":
      return "reachability and TLS only";
    default: {
      const exhaustive: never = spec.kind;
      throw new Error(`Unhandled source kind: ${String(exhaustive)}`);
    }
  }
}

function buildSources(now: Date): SourceSpec[] {
  const forecastStart = utcDay(-1, now);
  const forecastEnd = utcDay(7, now);
  const dailyStart = utcDay(-7, now);
  const dailyEnd = utcDay(0, now);
  console.log(
    `windows utc forecast=${forecastStart}..${forecastEnd} daily=${dailyStart}..${dailyEnd}`,
  );
  const dailyIds = [936, 937, 857, 9];
  const daily: SourceSpec[] = dailyIds.map((seriesId) => ({
    name: `INA a5 daily ${seriesId}`,
    url: `https://alerta.ina.gob.ar/a5/obs/puntual/series/${seriesId}/observaciones?timestart=${dailyStart}&timeend=${dailyEnd}`,
    kind: "ina-daily",
    range: false,
    failsJobWhenUnreachable: false,
    seriesId,
  }));
  return [
    {
      name: "Prefectura current",
      url: "https://contenidosweb.prefecturanaval.gob.ar/alturas/",
      kind: "prefectura-current",
      range: false,
      failsJobWhenUnreachable: true,
    },
    {
      name: "Prefectura history",
      url: "https://contenidosweb.prefecturanaval.gob.ar/alturas/?page=historico&tiempo=30&id=120",
      kind: "prefectura-history",
      range: false,
      failsJobWhenUnreachable: false,
    },
    {
      name: "INA a5 forecast",
      url: `https://alerta.ina.gob.ar/a5/sim/calibrados?estacion_id=19&var_id=2&includeCorr=true&timestart=${forecastStart}&timeend=${forecastEnd}`,
      kind: "ina-forecast",
      range: false,
      failsJobWhenUnreachable: false,
    },
    ...daily,
    {
      name: "ONS",
      url: "https://ons-aws-prod-opendata.s3.amazonaws.com/dataset/dados_hidrologicos_di/DADOS_HIDROLOGICOS_RES_2026.csv",
      kind: "ons",
      range: true,
      failsJobWhenUnreachable: false,
    },
    {
      name: "EBY",
      url: "https://www.eby.org.ar/informe-hidrologico",
      kind: "eby",
      range: false,
      failsJobWhenUnreachable: false,
    },
  ];
}

function resultFromAttempt(spec: SourceSpec, attempt: Attempt): SourceResult {
  if (attempt.kind === "error") {
    return {
      name: spec.name,
      url: spec.url,
      reachable: false,
      httpStatus: null,
      tls: `${attempt.code}: ${attempt.message}`,
      contentType: null,
      size: null,
      elapsedMs: attempt.elapsedMs,
      parsed: spec.kind === "eby" ? "reachability and TLS only" : "not checked",
      failsJobWhenUnreachable: spec.failsJobWhenUnreachable,
    };
  }
  let parsed = parseBody(spec, attempt.body, attempt.contentLength, attempt.contentRange);
  if (attempt.truncated && spec.kind !== "ons") parsed = `${parsed}; truncated`;
  if (attempt.viaOpensslCa) {
    console.log(`tls verified with node --use-openssl-ca url=${spec.url}`);
  }
  return {
    name: spec.name,
    url: spec.url,
    reachable: true,
    httpStatus: attempt.status,
    tls: "ok",
    contentType: attempt.contentType,
    size: attempt.body.length,
    elapsedMs: attempt.elapsedMs,
    parsed,
    failsJobWhenUnreachable: spec.failsJobWhenUnreachable,
  };
}

function logResult(result: SourceResult): void {
  console.log(
    [
      `source=${result.name}`,
      `url=${result.url}`,
      `http=${result.httpStatus ?? "-"}`,
      `tls=${result.tls}`,
      `elapsedMs=${result.elapsedMs}`,
      `contentType=${result.contentType ?? "-"}`,
      `size=${result.size ?? "-"}`,
      `parsed=${result.parsed}`,
    ].join(" "),
  );
}

function escapeCell(value: string): string {
  const oneLine = value.replace(/\s+/g, " ").trim();
  const clipped = oneLine.length > 180 ? `${oneLine.slice(0, 177)}...` : oneLine;
  return clipped.replace(/\|/g, "\\|");
}

function summaryTable(results: SourceResult[]): string {
  const lines = [
    "| source | reachable | HTTP | TLS | parsed check | ms |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const result of results) {
    const cells = [
      result.name,
      result.reachable ? "yes" : "no",
      result.httpStatus === null ? "-" : String(result.httpStatus),
      result.tls,
      result.parsed,
      String(result.elapsedMs),
    ].map(escapeCell);
    lines.push(`| ${cells.join(" | ")} |`);
  }
  return `${lines.join("\n")}\n`;
}

function writeSummary(markdown: string): void {
  const path = process.env.GITHUB_STEP_SUMMARY;
  if (typeof path === "string" && path.length > 0) {
    appendFileSync(path, markdown, "utf8");
  }
  console.log(markdown);
}

async function checkSource(spec: SourceSpec): Promise<SourceResult> {
  console.log(`checking ${spec.name} ${spec.url}`);
  const attempt = await fetchWithRetries(spec.url, spec.range);
  const result = resultFromAttempt(spec, attempt);
  if (spec.kind === "ons" && attempt.kind === "ok" && attempt.status !== 206) {
    console.log(`ONS range response status=${attempt.status}; parsed the first 64 KB only`);
  }
  logResult(result);
  if (!result.reachable && !result.failsJobWhenUnreachable) {
    console.error(`Reported failure for ${result.name}: ${result.tls}`);
  }
  return result;
}

async function main(): Promise<void> {
  const results: SourceResult[] = [];
  for (const spec of buildSources(new Date())) {
    try {
      results.push(await checkSource(spec));
    } catch (err: unknown) {
      const details = detailsFromUnknown(err);
      const failed: SourceResult = {
        name: spec.name,
        url: spec.url,
        reachable: false,
        httpStatus: null,
        tls: `${details.code}: ${details.message}`,
        contentType: null,
        size: null,
        elapsedMs: 0,
        parsed: "checker error",
        failsJobWhenUnreachable: spec.failsJobWhenUnreachable,
      };
      logResult(failed);
      results.push(failed);
    }
  }
  writeSummary(summaryTable(results));
  const blocked = results.find((result) => result.failsJobWhenUnreachable && !result.reachable);
  if (blocked) {
    console.error(`Failing the job because ${blocked.name} is unreachable.`);
    process.exitCode = 1;
  }
  await closeDispatcher();
}

function serializeChild(result: FetchOnce): string {
  if (result.kind === "error") {
    return JSON.stringify({ ok: false, code: result.code, message: result.message, tls: result.tls });
  }
  return JSON.stringify({
    ok: true,
    status: result.status,
    contentType: result.contentType,
    contentLength: result.contentLength,
    contentRange: result.contentRange,
    truncated: result.truncated,
    bodyBase64: result.body.toString("base64"),
  });
}

async function opensslCaCli(url: string, mode: string): Promise<void> {
  if (mode !== "range" && mode !== "body") {
    process.stdout.write(
      JSON.stringify({ ok: false, code: "ERR_INVALID_ARG", message: "mode must be range or body", tls: false }),
    );
    return;
  }
  const result = await fetchOnce(url, mode === "range");
  process.stdout.write(serializeChild(result));
  await closeDispatcher();
}

async function entry(): Promise<void> {
  const index = process.argv.indexOf("--openssl-ca-fetch");
  if (index !== -1) {
    const url = process.argv[index + 1] ?? "";
    const mode = process.argv[index + 2] ?? "";
    await opensslCaCli(url, mode);
    return;
  }
  await main();
}

function isDirectExecution(): boolean {
  const entryPath = process.argv[1];
  if (!entryPath) return false;
  return import.meta.url === pathToFileURL(entryPath).href;
}

if (isDirectExecution()) {
  entry().catch(async (err: unknown) => {
    const details = detailsFromUnknown(err);
    if (process.argv.includes("--openssl-ca-fetch")) {
      process.stdout.write(JSON.stringify({ ok: false, code: details.code, message: details.message, tls: details.tls }));
    } else {
      console.error(`${details.code}: ${details.message}`);
      process.exitCode = 1;
    }
    await closeDispatcher();
  });
}
