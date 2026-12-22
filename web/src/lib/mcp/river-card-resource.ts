import type { McpServer } from "@modelcontextprotocol/server";

import { loadRiverCardDocument } from "./river-card-document";

/** MCP Apps, revision 2026-01-26: modelcontextprotocol.io/extensions/apps. */
export const MCP_APPS_EXTENSION = "io.modelcontextprotocol/ui";
export const RIVER_CARD_MIME_TYPE = "text/html;profile=mcp-app";
/**
 * Chats keep the card by its address. A change to the card's files needs a new number here, and a
 * chat that is already open keeps asking for the old one.
 */
export const RIVER_CARD_URI = "ui://riometrics/altura-v1.html";

const RIVER_CARD_NAME = "tarjeta-altura";
const RIVER_CARD_TITLE = "Tarjeta de la altura del río";

/** Goes in the tool and in each result. Some chats still read the older flat key. */
export const RIVER_CARD_LINK = {
  ui: { resourceUri: RIVER_CARD_URI },
  "ui/resourceUri": RIVER_CARD_URI,
} as const;

/** The card loads nothing from outside and paints its own background and border. */
const RIVER_CARD_UI = { ui: { csp: {}, prefersBorder: false } } as const;

export function registerRiverCard(server: McpServer): void {
  server.registerResource(
    RIVER_CARD_NAME,
    RIVER_CARD_URI,
    { title: RIVER_CARD_TITLE, mimeType: RIVER_CARD_MIME_TYPE, _meta: RIVER_CARD_UI },
    async () => ({
      contents: [
        {
          uri: RIVER_CARD_URI,
          mimeType: RIVER_CARD_MIME_TYPE,
          text: await loadRiverCardDocument(),
          _meta: RIVER_CARD_UI,
        },
      ],
    }),
  );
}
