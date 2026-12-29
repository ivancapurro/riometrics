import { PREFECTURA_STATION_ALLOWLIST } from "./constants.js";
import type { PrefecturaStationSpec } from "./types.js";

/**
 * Ports that are not Riometrics cities, matched on the same Prefectura table.
 * Catalog cities are appended so their Estado can be read without changing
 * the allowlisted station payload.
 */
const EXTRA_GAUGES: readonly PrefecturaStationSpec[] = [
  { slug: "andresito", port: "ANDRESITO", river: "IGUAZU", prefecturaId: "10" },
  { slug: "iguazu", port: "IGUAZU", river: "IGUAZU", prefecturaId: "20" },
  { slug: "posadas", port: "POSADAS", river: "PARANA", prefecturaId: "80" },
  { slug: "ituzaingo", port: "ITUZAINGO", river: "PARANA", prefecturaId: "90" },
  { slug: "ita-ibate", port: "ITA IBATE", river: "PARANA", prefecturaId: "100" },
  { slug: "itati", port: "ITATI", river: "PARANA", prefecturaId: "110" },
  { slug: "empedrado", port: "EMPEDRADO", river: "PARANA", prefecturaId: "150" },
  { slug: "bella-vista", port: "BELLA VISTA", river: "PARANA", prefecturaId: "160" },
  { slug: "la-paz", port: "LA PAZ", river: "PARANA", prefecturaId: "200" },
  { slug: "hernandarias", port: "HERNANDARIAS", river: "PARANA", prefecturaId: "220" },
  { slug: "diamante", port: "DIAMANTE", river: "PARANA", prefecturaId: "250" },
  { slug: "san-lorenzo", port: "SAN LORENZO", river: "PARANA", prefecturaId: "270" },
  { slug: "pilcomayo", port: "PILCOMAYO", river: "PARAGUAY", prefecturaId: "490" },
  { slug: "bouvier", port: "BOUVIER", river: "PARAGUAY", prefecturaId: "500" },
  { slug: "puerto-bermejo", port: "BERMEJO", river: "PARAGUAY", prefecturaId: "520" },
  { slug: "las-palmas", port: "LAS PALMAS", river: "PARAGUAY", prefecturaId: "525" },
  { slug: "isla-del-cerrito", port: "ISLA DEL CERRITO", river: "PARAGUAY", prefecturaId: "530" },
  { slug: "el-soberbio", port: "EL SOBERBIO", river: "URUGUAY", prefecturaId: "531" },
  { slug: "san-javier", port: "SAN JAVIER", river: "URUGUAY", prefecturaId: "540" },
  { slug: "garruchos", port: "GARRUCHOS", river: "URUGUAY", prefecturaId: "560" },
  { slug: "alvear", port: "ALVEAR", river: "URUGUAY", prefecturaId: "580" },
  { slug: "yapeyu", port: "YAPEYU", river: "URUGUAY", prefecturaId: "600" },
  { slug: "federacion", port: "FEDERACION", river: "URUGUAY", prefecturaId: "650" },
  { slug: "salto-grande", port: "SALTO GRANDE ARRIBA", river: "URUGUAY", prefecturaId: "670" },
  { slug: "colon", port: "COLON", river: "URUGUAY", prefecturaId: "710" },
];

export const PREFECTURA_GAUGE_CATALOG: readonly PrefecturaStationSpec[] = [
  ...EXTRA_GAUGES,
  ...Object.values(PREFECTURA_STATION_ALLOWLIST),
];
