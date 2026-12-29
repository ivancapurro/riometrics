// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import {
  paraguayStationsFor,
  type UpstreamGaugeReading,
  upstreamStationsFor,
} from "../lib/upstream-stations";
import { UpstreamStrip } from "./upstream-strip";

const NBSP = "\u00A0";

afterEach(() => {
  cleanup();
});

test("each upstream chip shows height, trend, and time, ordered toward the city", () => {
  const stations = upstreamStationsFor("paso-de-la-patria", {
    andresito: {
      heightM: 3.3,
      estado: "CRECE",
      variationM: 0.2,
      observedAt: new Date("2026-11-11T15:00:00.000Z"),
    },
    iguazu: {
      heightM: 25.1,
      estado: "ESTACIONARIO",
      variationM: 0,
      observedAt: new Date("2026-11-11T21:00:00.000Z"),
    },
    ituzaingo: {
      heightM: 3.42,
      estado: "ESTACIONARIO",
      variationM: null,
      observedAt: new Date("2026-11-11T15:00:00.000Z"),
    },
    itati: {
      heightM: null,
      estado: "BAJA",
      variationM: null,
      observedAt: null,
    },
  });
  render(<UpstreamStrip stations={stations} paraguayStations={[]} />);
  const strip = screen.getByTestId("upstream-strip");
  const text = strip.textContent ?? "";
  expect(text.indexOf("Andresito")).toBeLessThan(text.indexOf("Iguazú"));
  expect(text.indexOf("Iguazú")).toBeLessThan(text.indexOf("Itatí"));
  expect(screen.getByTestId("upstream-andresito").textContent).toContain(`3,30${NBSP}m`);
  expect(screen.getByTestId("upstream-andresito").textContent).toContain(`sube +0,20${NBSP}m`);
  expect(screen.getByTestId("upstream-iguazu").textContent).toContain(`25,10${NBSP}m`);
  expect(
    screen.getByTestId("upstream-ituzaingo").querySelector(".upstream-state")?.textContent,
  ).toBe("quieto");
  expect(screen.getByTestId("upstream-ituzaingo").querySelector(".upstream-sep")?.textContent).toBe(
    "·",
  );
  expect(screen.getByTestId("upstream-ituzaingo").querySelector("time")?.textContent).toBe(
    "11/11 12:00",
  );
  expect(screen.getByTestId("upstream-itati").querySelector(".upstream-height")).toBeNull();
  expect(screen.getByTestId("upstream-itati").querySelector(".upstream-state")?.textContent).toBe(
    "baja",
  );
  expect(screen.getByTestId("upstream-itati").querySelector(".upstream-sep")).toBeNull();
  expect(
    screen.getByTestId("upstream-andresito").querySelector("time")?.getAttribute("datetime"),
  ).toBe("2026-11-11T15:00:00.000Z");
  expect(text).toContain("sube");
  expect(text).toContain("quieto");
  expect(text).toContain("baja");
  expect(text).not.toContain("Posadas");
  expect(text).toContain("Fuente: Prefectura Naval Argentina");
  expect(strip.querySelector(".upstream-arrow-up")?.getAttribute("aria-hidden")).toBe("true");
});

test("the Paraguay ports go in their own list, under the ports upstream", () => {
  const gauges = {
    itati: steadyGauge(7.21),
    formosa: steadyGauge(5.13),
    "isla-del-cerrito": steadyGauge(7.25),
  };

  render(
    <UpstreamStrip
      stations={upstreamStationsFor("paso-de-la-patria", gauges)}
      paraguayStations={paraguayStationsFor("paso-de-la-patria", gauges)}
    />,
  );

  const upstream = screen.getByRole("list", { name: "Aguas arriba" });
  const paraguay = screen.getByRole("list", { name: "Río Paraguay" });
  expect(upstream.textContent).toContain("Itatí");
  expect(upstream.textContent).not.toContain("Isla del Cerrito");
  expect(paraguay.textContent).toContain(`Isla del Cerrito7,25${NBSP}m`);
  expect(screen.getByTestId("upstream-paraguay").textContent).toContain(
    "Se junta con el Paraná en la Isla del Cerrito",
  );
});

test("without Paraguay ports there is no Paraguay group", () => {
  const stations = upstreamStationsFor("goya", { empedrado: steadyGauge(6) });

  render(<UpstreamStrip stations={stations} paraguayStations={[]} />);

  expect(screen.getByTestId("upstream-strip")).toBeTruthy();
  expect(screen.queryByTestId("upstream-paraguay")).toBeNull();
});

function steadyGauge(heightM: number): UpstreamGaugeReading {
  return { heightM, estado: "ESTACIONARIO", variationM: 0, observedAt: null };
}
