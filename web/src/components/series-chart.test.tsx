// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test } from "vitest";

import { EVACUATION_HEIGHT_CM } from "../lib/constants";
import type { ChartDatum } from "../lib/series-chart-geometry";
import { SeriesChart, type SeriesChartProps } from "./series-chart";

const LEVELS = [
  { value: 650, label: "Alerta 6,50 m" },
  { value: EVACUATION_HEIGHT_CM, label: "Evacuación 7,00 m" },
];

const GAP_POINTS: ChartDatum[] = [
  { date: "2026-10-18", value: 400 },
  { date: "2026-10-19", value: 410 },
  { date: "2026-10-21", value: 430 },
  { date: "2026-10-22", value: 440 },
];

afterEach(() => {
  cleanup();
});

test("an empty series draws no axes", () => {
  const { container } = render(<SeriesChart {...chartProps([])} />);

  expect(container.querySelector("svg")).toBeNull();
});

test("a missing day draws two separate lines", () => {
  render(<SeriesChart {...chartProps(GAP_POINTS)} />);

  expect(screen.getAllByTestId("series-segment")).toHaveLength(2);
  expect(screen.getByText("Alerta 6,50 m")).toBeTruthy();
  expect(screen.getByText("Evacuación 7,00 m")).toBeTruthy();
});

test("ArrowRight and a click both select a point", () => {
  render(<ChartHarness />);

  fireEvent.keyDown(screen.getByTestId("series-chart"), { key: "ArrowRight" });
  expect(screen.getByTestId("chosen").textContent).toBe("2026-10-18");

  fireEvent.click(screen.getByTestId("series-point-2026-10-22"));
  expect(screen.getByTestId("chosen").textContent).toBe("2026-10-22");
});

function ChartHarness() {
  const [date, setDate] = useState<string | null>(null);
  return (
    <>
      <SeriesChart {...chartProps(GAP_POINTS)} selectedDate={date} onSelectDate={setDate} />
      <p data-testid="chosen">{date}</p>
    </>
  );
}

function chartProps(points: readonly ChartDatum[]): SeriesChartProps {
  return {
    points,
    levels: LEVELS,
    yMaxAtLeast: EVACUATION_HEIGHT_CM,
    domainStart: "2026-09-22",
    domainEnd: "2026-10-22",
    formatDate: (date) => date.slice(8),
    pointLabel: (point) => point.date,
    ariaLabel: "Serie",
    selectedDate: null,
    onSelectDate: () => undefined,
  };
}
