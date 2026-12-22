import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { BRAND_NAME } from "../constants";

/** Traced into the /mcp function by `outputFileTracingIncludes` in next.config.ts. */
const CARD_DIRECTORY = "src/lib/mcp/card";
const FONT_DIRECTORY = "src/fonts";
const CARD_FONTS = [
  { file: "barlow-condensed-latin-600-normal.woff2", weight: 600 },
  { file: "barlow-condensed-latin-700-normal.woff2", weight: 700 },
] as const;

let loading: Promise<string> | null = null;

/** The same document for every question: the river's data reaches the card as a message. */
export async function loadRiverCardDocument(): Promise<string> {
  loading ??= buildDocument();
  try {
    return await loading;
  } catch (error) {
    loading = null;
    throw error;
  }
}

async function buildDocument(): Promise<string> {
  const [styles, script, ...fonts] = await Promise.all([
    readText(join(process.cwd(), CARD_DIRECTORY, "card.css")),
    readText(join(process.cwd(), CARD_DIRECTORY, "card.js")),
    ...CARD_FONTS.map(fontFace),
  ]);
  return `<!DOCTYPE html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${BRAND_NAME}</title>
<style>
${fonts.join("\n")}
${styles}</style>
</head>
<body>
<main id="tarjeta" class="card" aria-busy="true">
<p class="card-message">Cargando la altura del río…</p>
</main>
<script>
${script}</script>
</body>
</html>
`;
}

/** Inside the document because a chat's sandbox blocks other origins. */
async function fontFace({ file, weight }: (typeof CARD_FONTS)[number]): Promise<string> {
  const bytes = await readFile(join(process.cwd(), FONT_DIRECTORY, file));
  return `@font-face { font-family: "Barlow Condensed"; font-weight: ${weight}; src: url("data:font/woff2;base64,${bytes.toString("base64")}") format("woff2"); }`;
}

async function readText(path: string): Promise<string> {
  return await readFile(path, "utf8");
}
