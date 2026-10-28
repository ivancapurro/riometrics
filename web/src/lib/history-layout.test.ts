import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("the series chart has no INA fetch of its own", () => {
  const source = readFileSync(new URL("../components/series-chart.tsx", import.meta.url), "utf8");

  expect(source).not.toContain("fetch");
  expect(source).not.toContain("alerta.ina");
  expect(source).not.toContain("parseSeries18");
  expect(source).not.toContain("riverStatus");
});

test("history controls wrap and the chart fills the width without clipping text", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const history = css.slice(css.indexOf(".river-history"));

  expect(history).toContain(".history-periods");
  expect(history).toContain("flex-wrap: wrap");
  expect(history).toContain(".history-levels");
  expect(history).toContain(".series-chart-svg");
  expect(history).toContain("width: 100%");
  expect(history).toContain("max-width: 100%");
  expect(history).not.toContain("text-overflow");
  expect(history).not.toContain("ellipsis");
  expect(history).not.toContain("white-space: nowrap");
  expect(history).not.toContain("overflow-x: scroll");
  expect(history).not.toContain("overflow-x: auto");
});
