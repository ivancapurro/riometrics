import { MS_PER_MINUTE, MS_PER_SECOND } from "../constants";

export const MCP_SERVER_NAME = "riometrics";
export const MCP_SERVER_TITLE = "Riometrics";
/** Goes up when a tool or an answer changes. */
export const MCP_SERVER_VERSION = "1.1.0";
export const MCP_INSTRUCTIONS =
  "Alturas de los ríos Paraná, Paraguay y Uruguay en 13 ciudades del Litoral argentino, con datos públicos del INA y de Prefectura Naval Argentina. No es una alerta oficial: ante una emergencia, seguí a Defensa Civil y al Municipio. Al responder, decí siempre la altura con su fecha, su hora de Argentina y su fuente. Si «dato_viejo» es verdadero, avisalo antes que la altura. Si la respuesta trae «error», decí que no hay dato: no estimes ni inventes una altura. El campo «tarjeta» es solo para dibujar la tarjeta: respondé con los otros campos.";
export const MCP_CITY_DESCRIPTION = "Ciudad a consultar.";
export const MCP_FAILURE_TEXT =
  "Riometrics no pudo responder esta consulta. No hay dato: no inventes una altura.";

const MCP_MAX_BODY_KIBIBYTES = 16;
const BYTES_PER_KIBIBYTE = 1024;
/** A real question takes less than 1 KiB. */
export const MCP_MAX_BODY_BYTES = MCP_MAX_BODY_KIBIBYTES * BYTES_PER_KIBIBYTE;

const MCP_SOURCE_FRESH_MINUTES = 5;
export const MCP_SOURCE_FRESH_MS = MCP_SOURCE_FRESH_MINUTES * MS_PER_MINUTE;
const MCP_SOURCE_REST_SECONDS = 30;
export const MCP_SOURCE_REST_MS = MCP_SOURCE_REST_SECONDS * MS_PER_SECOND;

const MCP_CARD_HISTORY_WAIT_SECONDS = 3;
/** How long a height that is ready waits for the card's chart. Later than this, no chart. */
export const MCP_CARD_HISTORY_WAIT_MS = MCP_CARD_HISTORY_WAIT_SECONDS * MS_PER_SECOND;
