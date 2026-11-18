// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";

import { shiftCalendarDate } from "../lib/calendar-date";
import {
  buildSeriesPlot,
  type ChartDatum,
  type ChartTrend,
  type SeriesPlot,
} from "../lib/series-chart-geometry";
import { SeriesChart, type SeriesChartProps } from "./series-chart";

const EVACUATION_HEIGHT_CM = 700;

const TREND_LABEL =
  "Tendencia: INA (Inst. Nacional del Agua), estación Corrientes, publicada el 22/10";
const SCALE_NOTE = "Ojo: la tendencia es de la escala de Corrientes, no de Paso de la Patria.";
const TREND: ChartTrend = {
  todayDate: "2026-10-22",
  label: TREND_LABEL,
  points: [
    { date: "2026-10-22", lowerCm: 400, meanCm: 430, upperCm: 460 },
    { date: "2026-10-25", lowerCm: 380, meanCm: 420, upperCm: 470 },
  ],
};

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

const THIRTY_DAY_COUNT = 30;
const YEAR_POINT_COUNT = 365;
const TAPPED_OFFSET = 10;
const YEAR_TAPPED_OFFSET = 180;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("an empty series draws no axes", () => {
  const { container } = render(<SeriesChart {...chartProps([])} />);

  expect(container.querySelector("svg")).toBeNull();
});

test("a missing day draws two separate lines", () => {
  render(<SeriesChart {...chartProps(GAP_POINTS)} />);

  expect(screen.getAllByTestId("series-segment")).toHaveLength(2);
  expect(screen.getByTestId("series-level-650").getAttribute("stroke-dasharray")).toBe("5 4");
  expect(screen.getByTestId("series-level-700").getAttribute("stroke-dasharray")).toBe("2 3");
  expect(screen.getByText("Alerta 6,50 m")).toBeTruthy();
  expect(screen.getByText("Evacuación 7,00 m")).toBeTruthy();
});

test("the y axis shows whole meters from 4 m up to the 7 m evacuation line", () => {
  const { container } = render(<SeriesChart {...chartProps(GAP_POINTS)} />);
  const labels = Array.from(container.querySelectorAll("text"), (item) => item.textContent);

  expect(labels).toEqual(expect.arrayContaining(["4\u00A0m", "5\u00A0m", "6\u00A0m", "7\u00A0m"]));
});

test("ArrowRight and a click both select a point", () => {
  const props = chartProps(GAP_POINTS);
  render(<ChartHarness points={GAP_POINTS} />);

  fireEvent.keyDown(screen.getByRole("slider"), { key: "ArrowRight" });
  expect(screen.getByTestId("chosen").textContent).toBe("2026-10-18");

  tapDate(buildSeriesPlot(props), "2026-10-22");
  expect(screen.getByTestId("chosen").textContent).toBe("2026-10-22");
});

test("tapping a day in 30 consecutive days selects that day", () => {
  const points = consecutiveDays("2026-09-23", THIRTY_DAY_COUNT);
  const tapped = points[TAPPED_OFFSET];
  const next = points[TAPPED_OFFSET + 1];
  if (tapped === undefined || next === undefined) {
    throw new Error("the 30-day series is missing the tapped day");
  }
  render(<ChartHarness points={points} />);

  tapDate(buildSeriesPlot(chartProps(points)), tapped.date);

  expect(screen.getByTestId("chosen").textContent).toBe(tapped.date);
  expect(screen.getByTestId("chosen").textContent).not.toBe(next.date);
});

test("tapping one day in 365 points selects that day", () => {
  const points = consecutiveDays("2025-10-24", YEAR_POINT_COUNT);
  const tapped = points[YEAR_TAPPED_OFFSET];
  if (tapped === undefined) {
    throw new Error("the 365-point series is missing the tapped day");
  }
  render(<ChartHarness points={points} />);

  tapDate(buildSeriesPlot(chartProps(points)), tapped.date);

  expect(screen.getByTestId("chosen").textContent).toBe(tapped.date);
});

test("the level labels sit in the right margin, outside the data area", () => {
  const props = chartProps(GAP_POINTS);
  const plot = buildSeriesPlot(props);
  render(<SeriesChart {...props} />);

  const label = screen.getByTestId("series-level-label-650");
  expect(label.textContent).toBe("Alerta 6,50 m");
  expect(label.getAttribute("text-anchor")).toBe("start");
  expect(Number(label.getAttribute("x"))).toBeGreaterThan(plot.plotRight);
  expect(screen.getByTestId("series-level-label-700").textContent).toBe("Evacuación 7,00 m");
});

test("only the latest reading and the selected point are drawn as dots", () => {
  const { unmount } = render(<SeriesChart {...chartProps(GAP_POINTS)} />);

  expect(screen.getByTestId("series-point-latest").getAttribute("data-date")).toBe("2026-10-22");
  expect(screen.queryByTestId("series-point-selected")).toBeNull();
  unmount();

  render(<SeriesChart {...chartProps(GAP_POINTS)} selectedDate="2026-10-19" />);

  expect(screen.getByTestId("series-point-selected").getAttribute("data-date")).toBe("2026-10-19");
});

test("the alert and evacuation zones are painted on the scale and a grid line runs per meter", () => {
  const { container } = render(<SeriesChart {...chartProps(GAP_POINTS)} />);

  expect(screen.getByTestId("series-zone-0").getAttribute("class")).toBe("series-zone-alert");
  expect(screen.getByTestId("series-zone-1").getAttribute("class")).toBe("series-zone-evacuation");
  expect(container.querySelectorAll(".series-grid-line").length).toBeGreaterThan(0);
});

test("a trend draws a band with a dashed line apart from the history line", () => {
  render(<SeriesChart {...chartProps(GAP_POINTS, TREND)} />);

  expect(screen.getByTestId("series-trend-label").textContent).toBe(TREND_LABEL);
  expect(screen.getByTestId("series-trend-band").getAttribute("class")).toBe("series-trend-band");
  expect(screen.getByTestId("series-trend-line").getAttribute("class")).toBe("series-trend-line");
  expect(screen.getAllByTestId("series-segment")[0]?.getAttribute("class")).toBe("series-line");
});

test("a scale note is shown under the trend label, and only with a trend", () => {
  const { unmount } = render(
    <SeriesChart {...chartProps(GAP_POINTS, TREND)} trendScaleNote={SCALE_NOTE} />,
  );

  expect(screen.getByTestId("series-scale-note").textContent).toBe(SCALE_NOTE);
  expect(screen.getByTestId("series-trend-label").nextElementSibling).toBe(
    screen.getByTestId("series-scale-note"),
  );
  unmount();

  render(<SeriesChart {...chartProps(GAP_POINTS)} trendScaleNote={SCALE_NOTE} />);
  expect(screen.queryByTestId("series-scale-note")).toBeNull();
});

test("the today line and its label are drawn only when a trend is shown", () => {
  const { unmount } = render(<SeriesChart {...chartProps(GAP_POINTS, TREND)} />);

  expect(screen.getByTestId("series-trend-today")).toBeTruthy();
  expect(screen.getByTestId("series-today-label").textContent).toBe("Hoy");
  unmount();

  render(<SeriesChart {...chartProps(GAP_POINTS)} />);
  expect(screen.queryByTestId("series-trend-today")).toBeNull();
  expect(screen.queryByTestId("series-trend-band")).toBeNull();
  expect(screen.queryByTestId("series-trend-label")).toBeNull();
});

test("a past day inside the visible range marks that date apart from Hoy, and returning to today clears it", () => {
  const { rerender } = render(
    <SeriesChart {...chartProps(GAP_POINTS, TREND)} pastDay="2026-10-19" />,
  );

  const pastLine = screen.getByTestId("series-past-day-line");
  const pastLabel = screen.getByTestId("series-past-day-label");
  const todayLine = screen.getByTestId("series-trend-today");
  const todayLabel = screen.getByTestId("series-today-label");

  expect(pastLine.getAttribute("data-date")).toBe("2026-10-19");
  expect(pastLine.getAttribute("class")).toBe("series-past-day-line");
  expect(todayLine.getAttribute("class")).toBe("series-trend-today");
  expect(pastLabel.textContent).toBe("19/10");
  expect(todayLabel.textContent).toBe("Hoy");
  expect(Number(pastLine.getAttribute("x1"))).toBeLessThan(Number(todayLine.getAttribute("x1")));

  rerender(<SeriesChart {...chartProps(GAP_POINTS, TREND)} pastDay={null} />);

  expect(screen.queryByTestId("series-past-day-line")).toBeNull();
  expect(screen.queryByTestId("series-past-day-label")).toBeNull();
  expect(screen.getByTestId("series-trend-today")).toBeTruthy();
  expect(screen.getByTestId("series-today-label").textContent).toBe("Hoy");
});

function ChartHarness({ points }: { points: readonly ChartDatum[] }) {
  const [date, setDate] = useState<string | null>(null);
  return (
    <>
      <SeriesChart {...chartProps(points)} selectedDate={date} onSelectDate={setDate} />
      <p data-testid="chosen">{date}</p>
    </>
  );
}

function chartProps(points: readonly ChartDatum[], trend?: ChartTrend): SeriesChartProps {
  const first = points[0]?.date ?? "2026-09-22";
  const last = trend?.points[trend.points.length - 1]?.date ?? points[points.length - 1]?.date;
  return {
    points,
    levels: LEVELS,
    yMaxAtLeast: EVACUATION_HEIGHT_CM,
    domainStart: first,
    domainEnd: last ?? "2026-10-22",
    trend,
    pointLabel: (point) => point.date,
    ariaLabel: "Serie",
    idleValueText: "Serie",
    selectedDate: null,
    onSelectDate: () => undefined,
  };
}

function consecutiveDays(start: string, count: number): ChartDatum[] {
  return Array.from({ length: count }, (_item, index) => ({
    date: shiftCalendarDate(start, index),
    value: 400 + index,
  }));
}

function tapDate(plot: SeriesPlot, date: string): void {
  const slider = screen.getByRole("slider");
  const point = plot.points.find((item) => item.date === date);
  if (point === undefined) {
    throw new Error(`missing point ${date}`);
  }
  vi.spyOn(slider, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, plot.width, plot.height),
  );
  fireEvent.click(slider, { clientX: point.x });
}
