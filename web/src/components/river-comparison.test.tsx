// @vitest-environment happy-dom

import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";

import { annualPeaksFor, peakRanking } from "../lib/annual-peaks";
import { LOADING_CURRENT_READING } from "../lib/current-reading";
import { formatHistorySource, formatHistorySourceWithPrefectura } from "../lib/history-copy";
import type { FetchLike } from "../lib/types";
import {
  COMPARISON_LOADING_TEXT,
  COMPARISON_TITLE,
  COMPARISON_UNAVAILABLE_TEXT,
  PREFECTURA_PEAK_NOTE,
  peaksTitle,
  scaleZeroNote,
} from "../lib/year-comparison-copy";
import {
  cityFactory,
  currentReading,
  pasoCatalogOnNov9,
  rawObservation,
  rawSeries,
  requireCity,
} from "../test/builders";
import { deferredResponse, flushPendingWork, hang } from "../test/fetch-stubs";
import { RiverComparison } from "./river-comparison";

vi.mock("../lib/annual-peaks", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/annual-peaks")>();
  return {
    ...actual,
    annualPeaksFor: (slug: string) => {
      const catalog = actual.annualPeaksFor(slug);
      return catalog?.seriesId === 18 ? pasoCatalogOnNov9(catalog) : catalog;
    },
  };
});

const SCALE_ZERO_NOTE = scaleZeroNote(cityFactory(), 1956);
const CITY_WITHOUT_PEAKS = cityFactory({ slug: "ciudad-sin-picos", name: "Ciudad sin picos" });
const NBSP = "\u00A0";
const NOW = new Date("2026-11-09T15:00:00.000Z");
const now = () => NOW;
const BANNED_FLOOD_WORDS = /récord|máximo histórico|la mayor|superó/i;
const PENDING_TIMEOUT_MS = 5_000;
const LAST_READING_NOTICE = "Sin lectura de hoy: comparamos el 07/11, la última lectura del INA.";

afterEach(() => {
  cleanup();
});

test("a past day compares that day, and no selection still compares today", async () => {
  const later = new Date("2026-11-12T15:00:00.000Z");
  const recent = rawSeries([
    rawObservation({
      timestart: "2026-11-02T03:00:00.000Z",
      valorText: "6.40",
      seriesId: 18,
    }),
    rawObservation({
      timestart: "2026-11-12T03:00:00.000Z",
      valorText: "7.00",
      seriesId: 18,
    }),
  ]);
  const fetch = comparisonFetch({ "1983-11-02": dayBody("1983-11-02", "5.10") }, recent);
  const pastTitle = "El 02/11 contra otros años";
  const peakThroughToday = "hasta el 12/11";

  render(<RiverComparison city={cityFactory()} fetch={fetch} now={() => later} />);

  expect((await screen.findByTestId("comparison-today")).textContent).toBe(
    `12/11/2026: 7,00${NBSP}m`,
  );
  expect(screen.getByRole("heading", { name: COMPARISON_TITLE }).textContent).toBe(
    COMPARISON_TITLE,
  );
  expect(rowText("12/11/1983")).toBe("12/11/1983: sin dato");
  expect(screen.getByTestId("peak-ranking").textContent).toContain(peakThroughToday);
  cleanup();

  render(<RiverComparison city={cityFactory()} fetch={fetch} now={() => later} day="2026-11-02" />);

  expect((await screen.findByTestId("comparison-today")).textContent).toBe(
    `02/11/2026: 6,40${NBSP}m`,
  );
  expect(screen.getByRole("heading", { name: pastTitle }).textContent).toBe(pastTitle);
  expect(screen.queryByRole("heading", { name: COMPARISON_TITLE })).toBeNull();
  expect(rowText("02/11/1983")).toBe(`02/11/1983: 5,10${NBSP}m`);
  expect(screen.getByTestId("peak-ranking").textContent).toContain(peakThroughToday);
});

test("a past day with no reading says sin dato and keeps today's peak", async () => {
  const later = new Date("2026-11-12T15:00:00.000Z");
  const recent = rawSeries([
    rawObservation({
      timestart: "2026-11-12T03:00:00.000Z",
      valorText: "7.00",
      seriesId: 18,
    }),
  ]);

  render(
    <RiverComparison
      city={cityFactory()}
      fetch={comparisonFetch({ "1983-11-02": dayBody("1983-11-02", "5.10") }, recent)}
      now={() => later}
      day="2026-11-02"
    />,
  );

  const current = await screen.findByTestId("comparison-today");
  expect(current.textContent).toBe("02/11/2026: sin dato");
  expect(current.classList.contains("comparison-item-today")).toBe(true);
  expect(current.classList.contains("comparison-item-missing")).toBe(false);
  expect(screen.queryByTestId("comparison-empty")).toBeNull();
  expect(rowText("02/11/1983")).toBe(`02/11/1983: 5,10${NBSP}m`);
  expect(screen.getByTestId("peak-ranking").textContent).toContain("hasta el 12/11");
});

describe("with the page's current reading", () => {
  const city = cityFactory();
  const DEC_21 = new Date("2026-12-22T00:30:00.000Z");
  const dec21 = () => DEC_21;
  const recent = recentSeries([
    { date: "2026-12-19", meters: "8.40" },
    { date: "2026-12-21", meters: "8.58" },
  ]);
  const days = {
    "2023-12-21": dayBody("2023-12-21", "4.45"),
    "2023-12-19": dayBody("2023-12-19", "4.30"),
  };

  test("today's row and the 2026 bar show it, and the sources name Prefectura", async () => {
    render(
      <RiverComparison
        city={city}
        current={currentReading({ source: "prefectura", centimeters: 861 })}
        fetch={comparisonFetch(days, recent)}
        now={dec21}
      />,
    );

    expect((await screen.findByTestId("comparison-today")).textContent).toBe(
      `21/12/2026: 8,61${NBSP}m`,
    );
    expect(rowText("21/12/2023")).toBe(`21/12/2023: 4,45${NBSP}m`);
    expect(inProgressPeak().textContent).toContain(`8,61${NBSP}m hasta el 21/12`);
    expect(inProgressPeak().textContent).toContain(PREFECTURA_PEAK_NOTE);
    const section = screen.getByTestId("river-comparison").textContent;
    expect(section).toContain(formatHistorySourceWithPrefectura(city));
    expect(section).not.toContain("8,58");
  });

  test("an INA reading keeps the INA-only source and adds no Prefectura note", async () => {
    render(
      <RiverComparison
        city={city}
        current={currentReading({ source: "ina", centimeters: 858 })}
        fetch={comparisonFetch(days, recent)}
        now={dec21}
      />,
    );

    expect((await screen.findByTestId("comparison-today")).textContent).toBe(
      `21/12/2026: 8,58${NBSP}m`,
    );
    const section = screen.getByTestId("river-comparison").textContent;
    expect(section).toContain(formatHistorySource(city));
    expect(section).not.toContain("Prefectura");
  });

  test("a past day keeps its INA height while the 2026 bar follows the current reading", async () => {
    render(
      <RiverComparison
        city={city}
        current={currentReading({ source: "prefectura", centimeters: 861 })}
        day="2026-12-19"
        fetch={comparisonFetch(days, recent)}
        now={dec21}
      />,
    );

    expect((await screen.findByTestId("comparison-today")).textContent).toBe(
      `19/12/2026: 8,40${NBSP}m`,
    );
    expect(rowText("19/12/2023")).toBe(`19/12/2023: 4,30${NBSP}m`);
    expect(inProgressPeak().textContent).toContain(`8,61${NBSP}m hasta el 21/12`);
  });

  test("a new height on the same day updates the row without asking INA again", async () => {
    const seen: string[] = [];
    const fetch = recordingComparisonFetch(seen, { days, recent });
    const { rerender } = render(
      <RiverComparison
        city={city}
        current={currentReading({ source: "ina", centimeters: 858 })}
        fetch={fetch}
        now={dec21}
      />,
    );
    await screen.findByTestId("comparison-today");
    const requestsBefore = seen.length;

    rerender(
      <RiverComparison
        city={city}
        current={currentReading({ source: "prefectura", centimeters: 861 })}
        fetch={fetch}
        now={dec21}
      />,
    );

    expect(screen.getByTestId("comparison-today").textContent).toBe(`21/12/2026: 8,61${NBSP}m`);
    expect(seen).toHaveLength(requestsBefore);
  });

  test("waits for it instead of showing an INA height of its own", async () => {
    const seen: string[] = [];

    render(
      <RiverComparison
        city={city}
        current={LOADING_CURRENT_READING}
        fetch={recordingComparisonFetch(seen, { days, recent })}
        now={dec21}
      />,
    );
    await act(async () => {
      await flushPendingWork();
    });

    expect(screen.getByTestId("comparison-loading").textContent).toBe(COMPARISON_LOADING_TEXT);
    expect(seen).toEqual([]);
  });

  test("when INA is down today's row still shows it and only the past years say Sin dato del INA", async () => {
    const offline: FetchLike = async () => {
      throw new TypeError("offline");
    };

    render(
      <RiverComparison
        city={city}
        current={currentReading({ source: "prefectura", centimeters: 861 })}
        fetch={offline}
        now={dec21}
      />,
    );

    expect((await screen.findByTestId("comparison-today")).textContent).toBe(
      `21/12/2026: 8,61${NBSP}m`,
    );
    expect(rowText("21/12/2023")).toBe(`21/12/2023: ${COMPARISON_UNAVAILABLE_TEXT}`);
  });

  test("a reading from an earlier day says so and names its source", async () => {
    const twoDaysLater = () => new Date("2026-12-23T15:00:00.000Z");

    render(
      <RiverComparison
        city={city}
        current={currentReading({ source: "prefectura" })}
        fetch={comparisonFetch(days, recent)}
        now={twoDaysLater}
      />,
    );

    expect((await screen.findByTestId("comparison-notice")).textContent).toBe(
      "Sin lectura de hoy: comparamos el 21/12, la última lectura de Prefectura Naval.",
    );
  });
});

test("when INA fails on a past day the unavailable line names that day", async () => {
  const fetch: FetchLike = async () => {
    throw new TypeError("offline");
  };

  render(<RiverComparison city={cityFactory()} fetch={fetch} now={now} day="2026-11-02" />);

  expect((await screen.findByTestId("comparison-today")).textContent).toBe(
    `02/11/2026: ${COMPARISON_UNAVAILABLE_TEXT}`,
  );
  expect(screen.getByRole("heading", { name: "El 02/11 contra otros años" }).textContent).toBe(
    "El 02/11 contra otros años",
  );
});

test("Paso shows today's height against the same date, and sin dato when that year has none", async () => {
  render(
    <RiverComparison
      city={cityFactory()}
      fetch={comparisonFetch(
        { "1983-11-09": dayBody("1983-11-09", "5.10") },
        dayBody("2026-11-09", "7.09"),
      )}
      now={now}
    />,
  );

  expect((await screen.findByTestId("comparison-today")).textContent).toBe(
    `09/11/2026: 7,09${NBSP}m`,
  );
  expect(rowText("09/11/1983")).toBe(`09/11/1983: 5,10${NBSP}m`);
  expect(rowText("09/11/1992")).toBe("09/11/1992: sin dato");
  expect(rowElement("09/11/1983").classList.contains("comparison-item-measured")).toBe(true);
  expect(rowElement("09/11/1992").classList.contains("comparison-item-missing")).toBe(true);
  expect(screen.getByRole("heading", { name: COMPARISON_TITLE }).textContent).toBe(
    COMPARISON_TITLE,
  );
  const peaksHeading = peaksTitle(
    cityFactory(),
    peakRanking(annualPeaksFor("paso-de-la-patria")?.peaks ?? [], null).rows,
  );
  expect(screen.getByRole("heading", { name: peaksHeading }).textContent).toBe(peaksHeading);
  expect(screen.getByTestId("river-comparison").textContent).toContain(
    formatHistorySource(cityFactory()),
  );
  expect(screen.queryByTestId("comparison-notice")).toBeNull();
});

test("the scale note and the ranking are already visible while the comparison loads", () => {
  const pending: FetchLike = async (_url, init) => hang(init.signal);
  render(
    <RiverComparison
      city={cityFactory()}
      fetch={pending}
      now={now}
      timeoutMs={PENDING_TIMEOUT_MS}
    />,
  );

  expect(screen.getByTestId("comparison-loading").textContent).toBe(COMPARISON_LOADING_TEXT);
  expect(screen.getByTestId("scale-zero-note").textContent).toBe(SCALE_ZERO_NOTE);
  expect(screen.getByTestId("peak-ranking").textContent).toContain(`1983: 9,54${NBSP}m (21/06)`);
  expect(screen.getByTestId("peak-ranking").textContent).toContain("2026 (en curso)");
});

test("when INA fails the ranking stays and today says Sin dato del INA", async () => {
  const fetch: FetchLike = async () => {
    throw new TypeError("offline");
  };
  render(<RiverComparison city={cityFactory()} fetch={fetch} now={now} />);

  expect(screen.getByTestId("scale-zero-note").textContent).toBe(SCALE_ZERO_NOTE);
  expect(screen.getByTestId("peak-ranking").textContent).toContain(`1983: 9,54${NBSP}m (21/06)`);
  expect((await screen.findByTestId("comparison-today")).textContent).toBe(
    `09/11/2026: ${COMPARISON_UNAVAILABLE_TEXT}`,
  );
  expect(screen.queryByTestId("comparison-row")).toBeNull();
});

test("a height above a ranked peak shows 2026 ordered by year ascending and never says the banned words", async () => {
  render(
    <RiverComparison
      city={cityFactory()}
      fetch={comparisonFetch({}, dayBody("2026-11-09", "9.00"))}
      now={now}
    />,
  );
  await screen.findByTestId("comparison-today");

  const ranking = screen.getByTestId("peak-ranking").textContent ?? "";
  expect(ranking.indexOf("1983")).toBeLessThan(ranking.indexOf("1992"));
  expect(ranking.indexOf("1992")).toBeLessThan(ranking.indexOf("2026"));
  expect(ranking).toContain(`9,00${NBSP}m hasta el 09/11`);
  expect(screen.getByTestId("river-comparison").textContent).not.toMatch(BANNED_FLOOD_WORDS);
});

test("when today has no reading, the section compares the last one and says so", async () => {
  render(
    <RiverComparison
      city={cityFactory()}
      fetch={comparisonFetch({}, dayBody("2026-11-07", "6.20"))}
      now={now}
    />,
  );

  expect((await screen.findByTestId("comparison-notice")).textContent).toBe(LAST_READING_NOTICE);
  expect(screen.getByTestId("comparison-today").textContent).toBe(`07/11/2026: 6,20${NBSP}m`);
  expect(rowText("07/11/1983")).toBe("07/11/1983: sin dato");
});

test("a city without annual peaks shows no section and does not ask INA for it", () => {
  const seen: string[] = [];
  const fetch: FetchLike = async (url) => {
    seen.push(url);
    return new Response("[]", { status: 200 });
  };
  render(<RiverComparison city={CITY_WITHOUT_PEAKS} fetch={fetch} now={now} />);

  expect(screen.queryByTestId("river-comparison")).toBeNull();
  expect(seen).toEqual([]);
});

test("Concordia shows its own peaks, series, notes and past days over 15 m", async () => {
  const concordia = requireCity("concordia");
  const july23 = () => new Date("2026-07-23T15:00:00.000Z");
  const days = { "1983-07-23": dayBody("1983-07-23", "15.49", concordia.seriesId) };

  render(
    <RiverComparison
      city={concordia}
      fetch={comparisonFetch(days, dayBody("2026-07-23", "9.00", concordia.seriesId))}
      now={july23}
    />,
  );

  expect((await screen.findByTestId("comparison-today")).textContent).toBe(
    `23/07/2026: 9,00${NBSP}m`,
  );
  expect(rowText("23/07/1983")).toBe(`23/07/1983: 15,49${NBSP}m`);
  expect(barFillOf(screen.getByTestId("comparison-today"))).toBe("50%");
  const section = screen.getByTestId("river-comparison").textContent ?? "";
  expect(section).toContain("en Concordia (desde 1941)");
  expect(section).toContain(`1959: 17,82${NBSP}m (16/04)`);
  expect(section).toContain(scaleZeroNote(concordia, 1931));
  expect(section).toContain(formatHistorySource(concordia));
  expect(screen.getByTestId("peak-data-note").textContent).toContain(`15,62${NBSP}m el 13/04/1986`);
  expect(section).not.toContain("Paso de la Patria");
  expect(section).not.toMatch(BANNED_FLOOD_WORDS);
});

test("Paso de la Patria keeps its 10 m bars and shows no data notes", async () => {
  render(
    <RiverComparison
      city={cityFactory()}
      fetch={comparisonFetch({}, dayBody("2026-11-09", "7.00"))}
      now={now}
    />,
  );

  expect(barFillOf(await screen.findByTestId("comparison-today"))).toBe("70%");
  expect(screen.queryByTestId("peak-data-note")).toBeNull();
});

test("returning to today via day={null} restores the Hoy heading and today's reading", async () => {
  // Arrange
  const city = cityFactory();
  const laterNow = () => new Date("2026-11-12T15:00:00.000Z");
  const recent = recentSeries([
    { date: "2026-11-02", meters: "6.40" },
    { date: "2026-11-12", meters: "7.00" },
  ]);
  const fetch = comparisonFetch({ "1983-11-02": dayBody("1983-11-02", "5.10") }, recent);

  // Act
  const { rerender } = render(
    <RiverComparison city={city} fetch={fetch} now={laterNow} day="2026-11-02" />,
  );

  // Assert
  expect((await screen.findByTestId("comparison-today")).textContent).toBe(
    `02/11/2026: 6,40${NBSP}m`,
  );
  expect(screen.getByRole("heading", { name: "El 02/11 contra otros años" }).textContent).toBe(
    "El 02/11 contra otros años",
  );

  // Act
  rerender(<RiverComparison city={city} fetch={fetch} now={laterNow} day={null} />);

  // Assert
  expect((await screen.findByTestId("comparison-today")).textContent).toBe(
    `12/11/2026: 7,00${NBSP}m`,
  );
  expect(screen.getByRole("heading", { name: COMPARISON_TITLE }).textContent).toBe(
    COMPARISON_TITLE,
  );
});

test("a year-end past day 31/12 from the previous year compares against 31/12 of historical years", async () => {
  // Arrange
  const januaryNow = () => new Date("2026-01-10T15:00:00.000Z");
  const recent = recentSeries([
    { date: "2025-12-31", meters: "6.15" },
    { date: "2026-01-10", meters: "7.00" },
  ]);
  const fetch = comparisonFetch({ "1983-12-31": dayBody("1983-12-31", "5.40") }, recent);

  // Act
  render(<RiverComparison city={cityFactory()} fetch={fetch} now={januaryNow} day="2025-12-31" />);

  // Assert
  expect((await screen.findByTestId("comparison-today")).textContent).toBe(
    `31/12/2025: 6,15${NBSP}m`,
  );
  expect(screen.getByRole("heading", { name: "El 31/12 contra otros años" }).textContent).toBe(
    "El 31/12 contra otros años",
  );
  expect(rowText("31/12/1983")).toBe(`31/12/1983: 5,40${NBSP}m`);
});

test("selecting leap day 29/02 compares leap years, shows sin dato for non-leap years, and does not request 1983-02-", async () => {
  // Arrange
  const marchNow = () => new Date("2024-03-10T15:00:00.000Z");
  const recent = recentSeries([
    { date: "2024-02-29", meters: "5.80" },
    { date: "2024-03-10", meters: "6.10" },
  ]);
  const seen: string[] = [];
  const fetch = recordingComparisonFetch(seen, {
    days: { "1992-02-29": dayBody("1992-02-29", "4.20") },
    recent,
  });

  // Act
  render(<RiverComparison city={cityFactory()} fetch={fetch} now={marchNow} day="2024-02-29" />);

  // Assert
  expect((await screen.findByTestId("comparison-today")).textContent).toBe(
    `29/02/2024: 5,80${NBSP}m`,
  );
  expect(screen.getByRole("heading", { name: "El 29/02 contra otros años" }).textContent).toBe(
    "El 29/02 contra otros años",
  );
  expect(rowText("29/02/1992")).toBe(`29/02/1992: 4,20${NBSP}m`);
  expect(rowText("29/02/1983")).toBe("29/02/1983: sin dato");
  expect(seen.some((url) => url.includes("1983-02-"))).toBe(false);
});

test("near midnight UTC, selecting 2026-11-11 stays Hoy in late ART night and flips to El 11/11 after ART midnight", async () => {
  // Arrange
  const city = cityFactory();
  const lateArtNightNow = () => new Date("2026-11-12T01:30:00.000Z");
  const earlyArtMorningNow = () => new Date("2026-11-12T04:30:00.000Z");
  const recent = recentSeries([
    { date: "2026-11-11", meters: "6.80" },
    { date: "2026-11-12", meters: "7.00" },
  ]);
  const fetch = comparisonFetch({}, recent);

  // Act
  render(<RiverComparison city={city} fetch={fetch} now={lateArtNightNow} day="2026-11-11" />);

  // Assert
  expect((await screen.findByTestId("comparison-today")).textContent).toBe(
    `11/11/2026: 6,80${NBSP}m`,
  );
  expect(screen.getByRole("heading", { name: COMPARISON_TITLE }).textContent).toBe(
    COMPARISON_TITLE,
  );
  cleanup();

  // Act
  render(<RiverComparison city={city} fetch={fetch} now={earlyArtMorningNow} day="2026-11-11" />);

  // Assert
  expect((await screen.findByTestId("comparison-today")).textContent).toBe(
    `11/11/2026: 6,80${NBSP}m`,
  );
  expect(screen.getByRole("heading", { name: "El 11/11 contra otros años" }).textContent).toBe(
    "El 11/11 contra otros años",
  );
});

function inProgressPeak(): HTMLElement {
  const row = screen
    .getAllByTestId("peak-row")
    .find((item) => item.getAttribute("data-in-progress") === "true");
  if (row === undefined) {
    throw new Error("Missing the in-progress peak");
  }
  return row;
}

function barFillOf(row: HTMLElement): string | undefined {
  return row
    .querySelector<HTMLElement>(".comparison-bar-fill")
    ?.style.getPropertyValue("--bar-fill");
}

function rowText(label: string): string {
  return rowElement(label).textContent ?? "";
}

function rowElement(label: string): HTMLElement {
  const row = screen
    .getAllByTestId("comparison-row")
    .find((item) => item.textContent?.startsWith(label));
  if (row === undefined) {
    throw new Error(`Missing comparison row ${label}`);
  }
  return row;
}

function dayBody(date: string, meters: string, seriesId = cityFactory().seriesId): string {
  return rawSeries([
    rawObservation({
      timestart: `${date}T03:00:00.000Z`,
      valorText: meters,
      seriesId,
    }),
  ]);
}

function recentSeries(entries: readonly { date: string; meters: string }[]): string {
  return rawSeries(
    entries.map((entry) =>
      rawObservation({
        timestart: `${entry.date}T03:00:00.000Z`,
        valorText: entry.meters,
        seriesId: 18,
      }),
    ),
  );
}

function recordingComparisonFetch(
  seen: string[],
  input: { days: Record<string, string>; recent: string },
): FetchLike {
  const delegate = comparisonFetch(input.days, input.recent);
  return async (url, init) => {
    seen.push(url);
    return await delegate(url, init);
  };
}

function comparisonFetch(days: Record<string, string>, recent: string): FetchLike {
  return async (url) => {
    const params = new URL(url).searchParams;
    const start = params.get("timestart")?.slice(0, 10) ?? null;
    const end = params.get("timeend")?.slice(0, 10) ?? null;
    if (start !== null && start === end) {
      return new Response(days[start] ?? "[]", { status: 200 });
    }
    return new Response(recent, { status: 200 });
  };
}

function pasoComparisonFixture(
  input: { date?: string; meters?: string; yearMeters?: string } = {},
) {
  const date = input.date ?? "2026-11-09";
  const meters = input.meters ?? "7.00";
  const yearMeters = input.yearMeters ?? "5.10";
  return {
    days: { [`1983-${date.slice(5)}`]: dayBody(`1983-${date.slice(5)}`, yearMeters) },
    recent: recentSeries([{ date, meters }]),
  };
}

test("incrementing refreshTick updates today and historical rows across a day change without flashing loading", async () => {
  // Arrange
  const city = requireCity("paso-de-la-patria");
  const dayOne = pasoComparisonFixture({ date: "2026-11-09", meters: "7.00", yearMeters: "5.10" });
  const dayTwo = pasoComparisonFixture({ date: "2026-11-10", meters: "7.45", yearMeters: "5.80" });
  let currentNow = NOW;
  const nowFn = () => currentNow;
  let refreshPhase = false;
  const dayTwoRecentGate = deferredResponse();
  const fetch: FetchLike = async (url, init) => {
    const params = new URL(url).searchParams;
    const isDayRequest =
      params.get("timestart")?.slice(0, 10) === params.get("timeend")?.slice(0, 10);
    if (refreshPhase) {
      if (!isDayRequest) {
        return await dayTwoRecentGate.promise;
      }
      return await comparisonFetch(dayTwo.days, dayTwo.recent)(url, init);
    }
    return await comparisonFetch(dayOne.days, dayOne.recent)(url, init);
  };
  const { rerender } = render(
    <RiverComparison city={city} fetch={fetch} now={nowFn} refreshTick={0} />,
  );
  expect((await screen.findByTestId("comparison-today")).textContent).toBe(
    `09/11/2026: 7,00${NBSP}m`,
  );
  expect(rowText("09/11/1983")).toBe(`09/11/1983: 5,10${NBSP}m`);

  // Act: advance clock and bump refreshTick while refresh recent request is pending
  currentNow = new Date("2026-11-10T15:00:00.000Z");
  refreshPhase = true;
  rerender(<RiverComparison city={city} fetch={fetch} now={nowFn} refreshTick={1} />);

  // Assert: no loading flash while in-flight
  expect(screen.queryByTestId("comparison-loading")).toBeNull();
  expect(screen.getByTestId("comparison-today").textContent).toBe(`09/11/2026: 7,00${NBSP}m`);

  // Act: settle refresh
  await act(async () => {
    dayTwoRecentGate.resolve(new Response(dayTwo.recent, { status: 200 }));
    await flushPendingWork();
  });

  // Assert: today and historical row updated to Day 2
  await waitFor(() => {
    expect(screen.getByTestId("comparison-today").textContent).toBe(`10/11/2026: 7,45${NBSP}m`);
    expect(rowText("10/11/1983")).toBe(`10/11/1983: 5,80${NBSP}m`);
  });
});

test("keeps ready comparison rows when a background refresh returns HTTP 500", async () => {
  // Arrange
  const city = requireCity("paso-de-la-patria");
  const fixture = pasoComparisonFixture();
  const delegate = comparisonFetch(fixture.days, fixture.recent);
  const failureGate = deferredResponse();
  let shouldFail = false;
  let failedRefreshCalls = 0;
  const fetch: FetchLike = async (url, init) => {
    if (shouldFail) {
      failedRefreshCalls += 1;
      return await failureGate.promise;
    }
    return await delegate(url, init);
  };
  const { rerender } = render(
    <RiverComparison city={city} fetch={fetch} now={now} refreshTick={0} />,
  );
  expect((await screen.findByTestId("comparison-today")).textContent).toBe(
    `09/11/2026: 7,00${NBSP}m`,
  );
  expect(rowText("09/11/1983")).toBe(`09/11/1983: 5,10${NBSP}m`);

  // Act
  shouldFail = true;
  rerender(<RiverComparison city={city} fetch={fetch} now={now} refreshTick={1} />);
  await waitFor(() => {
    expect(failedRefreshCalls).toBe(1);
  });
  await act(async () => {
    failureGate.resolve(new Response("error", { status: 500 }));
    await flushPendingWork();
  });

  // Assert
  expect(failedRefreshCalls).toBe(1);
  expect(screen.getByTestId("comparison-today").textContent).toBe(`09/11/2026: 7,00${NBSP}m`);
  expect(rowText("09/11/1983")).toBe(`09/11/1983: 5,10${NBSP}m`);
  expect(screen.getByTestId("river-comparison").textContent).not.toContain(
    COMPARISON_UNAVAILABLE_TEXT,
  );
});

test("partial refresh failure keeps valid historical year rows intact instead of overwriting them with unavailable", async () => {
  // Arrange
  const city = requireCity("paso-de-la-patria");
  const dayOne = pasoComparisonFixture({ date: "2026-11-09", meters: "7.00", yearMeters: "5.10" });
  const dayTwoRecent = recentSeries([{ date: "2026-11-09", meters: "7.30" }]);
  let fail1983 = false;
  let failed1983Calls = 0;
  const fetch: FetchLike = async (url, init) => {
    if (fail1983 && url.includes("timestart=1983-11-09")) {
      failed1983Calls += 1;
      return new Response("error", { status: 500 });
    }
    const recent = fail1983 ? dayTwoRecent : dayOne.recent;
    return await comparisonFetch(dayOne.days, recent)(url, init);
  };
  const { rerender } = render(
    <RiverComparison city={city} fetch={fetch} now={now} refreshTick={0} />,
  );
  expect((await screen.findByTestId("comparison-today")).textContent).toBe(
    `09/11/2026: 7,00${NBSP}m`,
  );
  expect(rowText("09/11/1983")).toBe(`09/11/1983: 5,10${NBSP}m`);

  // Act: refresh succeeds for recent height but fails transiently for 1983
  fail1983 = true;
  rerender(<RiverComparison city={city} fetch={fetch} now={now} refreshTick={1} />);
  await waitFor(() => {
    expect(failed1983Calls).toBe(1);
    expect(screen.getByTestId("comparison-today").textContent).toBe(`09/11/2026: 7,30${NBSP}m`);
  });

  // Assert: 1983 row preserved instead of overwritten with unavailable text
  expect(rowText("09/11/1983")).toBe(`09/11/1983: 5,10${NBSP}m`);
  expect(screen.getByTestId("river-comparison").textContent).not.toContain(
    COMPARISON_UNAVAILABLE_TEXT,
  );
});

test("skips fetches on a non-comparison city and reloads once when returning to Paso de la Patria", async () => {
  // Arrange
  const paso = requireCity("paso-de-la-patria");
  const fixture = pasoComparisonFixture();
  const delegate = comparisonFetch(fixture.days, fixture.recent);
  let calls = 0;
  const fetch: FetchLike = async (url, init) => {
    calls += 1;
    return await delegate(url, init);
  };
  const { rerender } = render(
    <RiverComparison city={paso} fetch={fetch} now={now} refreshTick={0} />,
  );
  await screen.findByTestId("comparison-today");
  const initialCalls = calls;
  expect(initialCalls).toBeGreaterThan(0);

  // Act: switch to a city without peaks and advance refreshTick while comparison is disabled
  rerender(<RiverComparison city={CITY_WITHOUT_PEAKS} fetch={fetch} now={now} refreshTick={1} />);
  expect(screen.queryByTestId("river-comparison")).toBeNull();
  rerender(<RiverComparison city={CITY_WITHOUT_PEAKS} fetch={fetch} now={now} refreshTick={2} />);
  await act(async () => {
    await flushPendingWork();
  });
  expect(calls).toBe(initialCalls);

  // Act: return to Paso de la Patria
  rerender(<RiverComparison city={paso} fetch={fetch} now={now} refreshTick={3} />);

  // Assert
  await screen.findByTestId("comparison-today");
  expect(calls).toBe(initialCalls * 2);
});
