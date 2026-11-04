import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const PNG_SIZE_OFFSET = 16;
const FAVICON_PX = 192;
const PNG_FORMAT = "PNG";
const PNG_FORMAT_OFFSET = 1;
const PNG_FORMAT_END = 4;

test("the favicon is a Riometrics square in the ink color with white Ri, not Next's default", () => {
  const svg = readFileSync(new URL("./icon.svg", import.meta.url), "utf8");
  const ink = readFileSync(new URL("./globals.css", import.meta.url), "utf8").match(
    /--color-ink: (#[0-9a-f]{6});/,
  )?.[1];

  expect(svg).toContain("<title>Riometrics</title>");
  expect(svg).toContain(`fill="${ink}"`);
  expect(svg).toContain('fill="#ffffff"');
});

test("the PNG favicon for browsers that skip SVG is a 192 px PNG", () => {
  const png = readFileSync(new URL("./icon.png", import.meta.url));

  expect(png.subarray(PNG_FORMAT_OFFSET, PNG_FORMAT_END).toString("ascii")).toBe(PNG_FORMAT);
  expect(png.readUInt32BE(PNG_SIZE_OFFSET)).toBe(FAVICON_PX);
  expect(png.readUInt32BE(PNG_SIZE_OFFSET + 4)).toBe(FAVICON_PX);
});
