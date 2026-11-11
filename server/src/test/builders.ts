export type RowOverrides = {
  port?: string;
  river?: string;
  height?: string;
  dateTime?: string;
  stationId?: string;
};

const DEFAULT_PORT = "PASO DE LA PATRIA";
const DEFAULT_RIVER = "PARANA";
const DEFAULT_HEIGHT = "7.09";
const DEFAULT_DATE_TIME = "<b>09/NOV/26 - 1400</b>";
const DEFAULT_STATION_ID = "120";

export function buildPasoRowHtml(overrides: RowOverrides = {}): string {
  const port = overrides.port ?? DEFAULT_PORT;
  const river = overrides.river ?? DEFAULT_RIVER;
  const height = overrides.height ?? DEFAULT_HEIGHT;
  const dateTime = overrides.dateTime ?? DEFAULT_DATE_TIME;
  const stationId = overrides.stationId ?? DEFAULT_STATION_ID;

  return `
    <tr>
      <th data-label="Puerto:">${port}</th>
      <td data-label="Río:">${river}</td>
      <td data-label="Ultimo Registro:">${height}</td>
      <td data-label="Fecha Hora:">${dateTime}</td>
      <td><a href="/alturas/?page=historico&tiempo=7&id=${stationId}">Histórico</a></td>
    </tr>
  `;
}

export function buildHtmlDocument(tableContent: string): string {
  return `<!DOCTYPE html><html><body><table>${tableContent}</table></body></html>`;
}
