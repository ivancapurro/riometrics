import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("the series chart has no INA fetch of its own", () => {
  const source = readFileSync(new URL("../components/series-chart.tsx", import.meta.url), "utf8");

  expect(source).not.toContain("fetch");
  expect(source).not.toContain("alerta.ina");
  expect(source).not.toContain("parseSeriesText");
  expect(source).not.toContain("riverStatus");
});
