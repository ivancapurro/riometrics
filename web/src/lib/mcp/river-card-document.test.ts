import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

import { loadRiverCardDocument } from "./river-card-document";

const LIGHT_TOKEN = /^ {4}(--color-[\w-]+): light-dark\((#[0-9a-f]{6}), #[0-9a-f]{6}\);$/gm;

function source(path: string): string {
  return readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");
}

test("the card carries its own styles, script and fonts, and loads nothing from outside", async () => {
  const document = await loadRiverCardDocument();

  expect(document).toContain(source("./card/card.css"));
  expect(document).toContain(source("./card/card.js"));
  expect(document.match(/url\("data:font\/woff2;base64,/g)).toHaveLength(2);
  expect(document).not.toMatch(/(?:src|href)="|url\("?https?:|@import/);
});

test("the light colors are the page's own, with and without light-dark()", () => {
  const page = source("../../app/globals.css");
  const card = source("./card/card.css");

  const tokens = [...card.matchAll(LIGHT_TOKEN)];

  expect(tokens.length).toBeGreaterThan(0);
  for (const [, name, color] of tokens) {
    expect(page).toContain(`${name}: ${color};`);
    expect(card).toContain(`\n  ${name}: ${color};`);
  }
});
