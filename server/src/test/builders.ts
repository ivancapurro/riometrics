import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export type RowOverrides = {
  port?: string;
  river?: string;
  height?: string;
  dateTime?: string;
  stationId?: string;
  variation?: string;
  period?: string;
};

const DEFAULT_PORT = "PASO DE LA PATRIA";
const DEFAULT_RIVER = "PARANA";
const DEFAULT_HEIGHT = "7.09";
const DEFAULT_DATE_TIME = "<b>09/NOV/26 - 1400</b>";
const DEFAULT_STATION_ID = "120";

export function buildStationRowHtml(overrides: RowOverrides = {}): string {
  const port = overrides.port ?? DEFAULT_PORT;
  const river = overrides.river ?? DEFAULT_RIVER;
  const height = overrides.height ?? DEFAULT_HEIGHT;
  const dateTime = overrides.dateTime ?? DEFAULT_DATE_TIME;
  const stationId = overrides.stationId ?? DEFAULT_STATION_ID;
  const variationCell =
    overrides.variation === undefined
      ? ""
      : `\n      <td data-label="Variacion">${overrides.variation}</td>`;
  const periodCell =
    overrides.period === undefined
      ? ""
      : `\n      <td data-label="Periodo">${overrides.period}</td>`;

  return `
    <tr>
      <th data-label="Puerto:">${port}</th>
      <td data-label="Río:">${river}</td>
      <td data-label="Ultimo Registro:">${height}</td>${variationCell}${periodCell}
      <td data-label="Fecha Hora:">${dateTime}</td>
      <td><a href="/alturas/?page=historico&tiempo=7&id=${stationId}">Histórico</a></td>
    </tr>
  `;
}

export function buildPasoRowHtml(overrides: RowOverrides = {}): string {
  return buildStationRowHtml(overrides);
}

export function buildHtmlDocument(tableContent: string): string {
  return `<!DOCTYPE html><html><body><table>${tableContent}</table></body></html>`;
}

export function loadPrefecturaAlturasFixture(): string {
  const fixturePath = resolve(import.meta.dirname, "../fixtures/prefectura-alturas.html");
  return readFileSync(fixturePath, "utf-8");
}

export function buildOversizedStream(chunkBytes: number): {
  stream: ReadableStream<Uint8Array>;
  wasCancelled: () => boolean;
} {
  let cancelled = false;
  const chunk = new Uint8Array(chunkBytes);
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      controller.enqueue(chunk);
    },
    cancel() {
      cancelled = true;
    },
  });
  return { stream, wasCancelled: () => cancelled };
}
