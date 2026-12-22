// @vitest-environment happy-dom

import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  INA_ORIGIN,
  INA_STATIONS_API_PATH,
  MS_PER_HOUR,
  STATIONS_MAP_ATTRIBUTION,
  STATIONS_MAP_FOOTER_TEXT,
  STATIONS_MAP_LOCALE,
  STATIONS_MAP_TITLE,
  STATIONS_MAP_UNAVAILABLE_TEXT,
} from "../lib/constants";
import type { InaStationRecord } from "../lib/ina-stations";
import type { FetchLike } from "../lib/types";
import { currentReading, requireCity } from "../test/builders";
import { deferredResponse, flushPendingWork } from "../test/fetch-stubs";
import { RiverStationsMap } from "./river-stations-map";
import { mountStationsMap, type StationsMapHandle } from "./stations-map-canvas";

const NOW = new Date("2026-11-28T15:00:00.000Z");
const now = () => NOW;

const mapLibreMockState = vi.hoisted(() => ({
  attributionCalls: [] as Array<Record<string, unknown>>,
  mapOptions: [] as Array<Record<string, unknown>>,
  popupNodes: [] as HTMLElement[],
  removed: 0,
  onErrorHandler: null as (() => void) | null,
  onLoadHandler: null as (() => void) | null,
  onClickHandler: null as ((event: unknown) => void) | null,
  workerUrls: [] as string[],
  callOrder: [] as string[],
}));

vi.mock("maplibre-gl", () => {
  class MockMap {
    constructor(options: Record<string, unknown>) {
      mapLibreMockState.mapOptions.push(options);
      mapLibreMockState.callOrder.push("Map");
    }
    addControl = vi.fn();
    addSource = vi.fn();
    addLayer = vi.fn();
    fitBounds = vi.fn();
    on = vi.fn((event: string, ...args: unknown[]) => {
      const cb = args[args.length - 1];
      if (event === "error" && typeof cb === "function") {
        mapLibreMockState.onErrorHandler = cb as () => void;
      }
      if (event === "load" && typeof cb === "function") {
        mapLibreMockState.onLoadHandler = cb as () => void;
      }
      if (event === "click" && typeof cb === "function") {
        mapLibreMockState.onClickHandler = cb as (event: unknown) => void;
      }
    });
    remove = vi.fn(() => {
      mapLibreMockState.removed += 1;
    });
    getCanvas = vi.fn(() => ({ style: { cursor: "" } }));
  }
  class MockAttributionControl {
    constructor(options: Record<string, unknown>) {
      mapLibreMockState.attributionCalls.push(options);
    }
  }
  class MockPopup {
    setLngLat = vi.fn(() => this);
    setDOMContent = vi.fn((node: HTMLElement) => {
      mapLibreMockState.popupNodes.push(node);
      return this;
    });
    addTo = vi.fn(() => this);
  }
  const setWorkerUrl = vi.fn((url: string) => {
    mapLibreMockState.workerUrls.push(url);
    mapLibreMockState.callOrder.push("setWorkerUrl");
  });
  return {
    default: {
      Map: MockMap,
      AttributionControl: MockAttributionControl,
      Popup: MockPopup,
      setWorkerUrl,
    },
    Map: MockMap,
    AttributionControl: MockAttributionControl,
    Popup: MockPopup,
    setWorkerUrl,
  };
});

type ObserverCallback = (entries: IntersectionObserverEntry[]) => void;

class MockIntersectionObserver {
  private static instances: MockIntersectionObserver[] = [];
  private readonly callback: ObserverCallback;
  readonly disconnect = vi.fn();
  readonly observe = vi.fn();
  readonly unobserve = vi.fn();

  constructor(callback: ObserverCallback) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }

  static triggerIntersect(isIntersecting = true): void {
    for (const instance of MockIntersectionObserver.instances) {
      instance.callback([{ isIntersecting } as IntersectionObserverEntry]);
    }
  }

  static reset(): void {
    MockIntersectionObserver.instances = [];
  }
}

function buildTenStationsPayload(): { source: "INA"; stations: InaStationRecord[] } {
  const specs: Array<{
    slug: string;
    name: string;
    river: "PARANA" | "PARAGUAY";
    lon: number;
    lat: number;
    meters: number | null;
  }> = [
    { slug: "posadas", name: "Posadas", river: "PARANA", lon: -55.896, lat: -27.367, meters: 2.25 },
    {
      slug: "ituzaingo",
      name: "Ituzaingó",
      river: "PARANA",
      lon: -56.683,
      lat: -27.583,
      meters: 1.85,
    },
    { slug: "itati", name: "Itatí", river: "PARANA", lon: -58.244, lat: -27.269, meters: 6.8 },
    {
      slug: "paso-de-la-patria",
      name: "Paso de la Patria",
      river: "PARANA",
      lon: -58.575,
      lat: -27.316,
      meters: 4.12,
    },
    {
      slug: "corrientes",
      name: "Corrientes",
      river: "PARANA",
      lon: -58.834,
      lat: -27.469,
      meters: 4.05,
    },
    {
      slug: "barranqueras",
      name: "Barranqueras",
      river: "PARANA",
      lon: -58.933,
      lat: -27.483,
      meters: 3.95,
    },
    {
      slug: "bella-vista",
      name: "Bella Vista",
      river: "PARANA",
      lon: -59.048,
      lat: -28.508,
      meters: 3.6,
    },
    { slug: "goya", name: "Goya", river: "PARANA", lon: -59.265, lat: -29.141, meters: 3.42 },
    {
      slug: "formosa",
      name: "Formosa",
      river: "PARAGUAY",
      lon: -58.167,
      lat: -26.183,
      meters: 8.45,
    },
    {
      slug: "pilcomayo",
      name: "Pilcomayo",
      river: "PARAGUAY",
      lon: -57.651,
      lat: -25.371,
      meters: null,
    },
  ];

  return {
    source: "INA",
    stations: specs.map((s) => ({
      slug: s.slug,
      name: s.name,
      river: s.river,
      lon: s.lon,
      lat: s.lat,
      levels: { alertMeters: 6.5, evacuationMeters: 7.0 },
      latest:
        s.meters === null ? null : { meters: s.meters, observedAt: "2026-11-28T11:00:00.000Z" },
    })),
  };
}

function okFetch(): FetchLike {
  const body = JSON.stringify(buildTenStationsPayload());
  return async () =>
    new Response(body, {
      status: 200,
      headers: { "content-type": "application/json" },
    });
}

describe("RiverStationsMap", () => {
  beforeEach(() => {
    MockIntersectionObserver.reset();
    mapLibreMockState.attributionCalls = [];
    mapLibreMockState.popupNodes = [];
    mapLibreMockState.removed = 0;
    mapLibreMockState.onErrorHandler = null;
    mapLibreMockState.onLoadHandler = null;
    mapLibreMockState.onClickHandler = null;
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  test("lazy-loads canvas module only after IntersectionObserver reports intersecting", async () => {
    // Arrange
    const destroy = vi.fn();
    const mountStationsMap = vi.fn((): StationsMapHandle => ({ update: vi.fn(), destroy }));
    const loadCanvas = vi.fn(async () => ({ mountStationsMap }));

    render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={okFetch()}
        now={now}
        loadCanvas={loadCanvas}
      />,
    );

    // Assert before intersecting
    await screen.findByText("Posadas");
    expect(loadCanvas).not.toHaveBeenCalled();

    // Act: intersect
    await act(async () => {
      MockIntersectionObserver.triggerIntersect(true);
      await flushPendingWork();
    });

    // Assert after intersecting
    expect(loadCanvas).toHaveBeenCalledTimes(1);
    expect(mountStationsMap).toHaveBeenCalledTimes(1);
  });

  test("the page's city shows the current Prefectura reading and the footer names it", async () => {
    // Arrange / Act
    render(
      <RiverStationsMap
        city={requireCity("paso-de-la-patria")}
        current={currentReading({
          source: "prefectura",
          centimeters: 861,
          calendarDate: "2026-11-28",
          observedAtUtc: "2026-11-28T14:00:00.000Z",
        })}
        fetch={okFetch()}
        now={now}
        loadCanvas={vi.fn()}
      />,
    );
    await screen.findByText("Posadas");

    // Assert
    expect(findCardBySlug("paso-de-la-patria").textContent).toContain("8,61");
    expect(findCardBySlug("posadas").textContent).not.toContain("8,61");
    expect(
      screen.getByText(
        `${STATIONS_MAP_FOOTER_TEXT} Paso de la Patria: Prefectura Naval Argentina.`,
      ),
    ).toBeTruthy();
  });

  test.each(["INA", "Prefectura Naval"])("the map popup names %s as the source", (sourceLabel) => {
    // Arrange
    const handle = mountStationsMap({
      container: document.createElement("div"),
      items: [],
      onError: vi.fn(),
    });
    mapLibreMockState.onLoadHandler?.();
    const feature = {
      geometry: { type: "Point", coordinates: [-58.5, -27.3] },
      properties: {
        slug: "itati",
        name: "Itatí",
        heightText: "8,61 m",
        timeText: "28/11",
        sourceLabel,
      },
    };

    // Act
    mapLibreMockState.onClickHandler?.({ features: [feature] });

    // Assert
    expect(mapLibreMockState.popupNodes.at(-1)?.textContent).toContain(`${sourceLabel} · 28/11`);
    handle?.destroy();
  });

  test("renders flat accessible station list in allowlist order with 'Sin dato' for missing readings", async () => {
    // Arrange / Act
    render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={okFetch()}
        now={now}
        loadCanvas={vi.fn()}
      />,
    );

    // Assert
    expect(screen.getByRole("heading", { name: STATIONS_MAP_TITLE })).toBeTruthy();
    const items = await screen.findAllByTestId("station-map-item");
    expect(items).toHaveLength(10);
    expect(items.map((el) => el.getAttribute("data-slug"))).toEqual([
      "posadas",
      "ituzaingo",
      "itati",
      "paso-de-la-patria",
      "corrientes",
      "barranqueras",
      "bella-vista",
      "goya",
      "formosa",
      "pilcomayo",
    ]);
    expect(items[9]?.textContent).toContain("Pilcomayo");
    expect(items[9]?.textContent).toContain("Sin dato");
    expect(items[9]?.textContent).not.toContain("0,00");
  });

  test("highlights only the selected city when it is in the 10 stations, and none for rosario", async () => {
    // Arrange / Act
    const { rerender } = render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={okFetch()}
        now={now}
        loadCanvas={vi.fn()}
      />,
    );
    const itemsCorrientes = await screen.findAllByTestId("station-map-item");

    // Assert corrientes highlighted
    const highlighted = itemsCorrientes.filter(
      (el) => el.getAttribute("data-highlighted") === "true",
    );
    expect(highlighted).toHaveLength(1);
    expect(highlighted[0]?.getAttribute("data-slug")).toBe("corrientes");
    expect(highlighted[0]?.getAttribute("aria-current")).toBe("location");

    // Act: switch to rosario
    rerender(
      <RiverStationsMap
        city={requireCity("rosario")}
        fetch={okFetch()}
        now={now}
        loadCanvas={vi.fn()}
      />,
    );

    // Assert none highlighted and no aria-current
    await waitFor(() => {
      const itemsRosario = screen.getAllByTestId("station-map-item");
      expect(
        itemsRosario.filter((el) => el.getAttribute("data-highlighted") === "true"),
      ).toHaveLength(0);
      expect(itemsRosario.filter((el) => el.getAttribute("aria-current") !== null)).toHaveLength(0);
    });
  });

  test("hides map container and keeps text list when dynamic import rejects or WebGL is unavailable", async () => {
    // Arrange
    const failingImport = vi.fn(async () => {
      throw new Error("chunk failed");
    });

    render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={okFetch()}
        now={now}
        loadCanvas={failingImport}
      />,
    );
    await screen.findByText("Posadas");

    // Act
    await act(async () => {
      MockIntersectionObserver.triggerIntersect(true);
      await flushPendingWork();
    });

    // Assert
    expect(screen.queryByTestId("stations-map-canvas")).toBeNull();
    expect(screen.getAllByTestId("station-map-item")).toHaveLength(10);
  });

  test("hides map container and keeps text list when mountStationsMap returns null or fires onError", async () => {
    // Arrange
    const loadNullCanvas = vi.fn(async () => ({
      mountStationsMap: () => null,
    }));

    render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={okFetch()}
        now={now}
        loadCanvas={loadNullCanvas}
      />,
    );
    await screen.findByText("Posadas");

    // Act
    await act(async () => {
      MockIntersectionObserver.triggerIntersect(true);
      await flushPendingWork();
    });

    // Assert
    expect(screen.queryByTestId("stations-map-canvas")).toBeNull();
    expect(screen.getAllByTestId("station-map-item")).toHaveLength(10);
  });

  test("destroys the live map and hides the canvas when the map reports an error after mounting", async () => {
    // Arrange
    const destroy = vi.fn();
    let reportError: () => void = () => undefined;
    const mountStationsMap = vi.fn((options: { onError: () => void }): StationsMapHandle => {
      reportError = options.onError;
      return { update: vi.fn(), destroy };
    });
    const loadCanvas = vi.fn(async () => ({ mountStationsMap }));
    render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={okFetch()}
        now={now}
        loadCanvas={loadCanvas}
      />,
    );
    await screen.findByText("Posadas");
    await act(async () => {
      MockIntersectionObserver.triggerIntersect(true);
      await flushPendingWork();
    });
    expect(destroy).not.toHaveBeenCalled();

    // Act
    await act(async () => {
      reportError();
      await flushPendingWork();
    });

    // Assert
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("stations-map-canvas")).toBeNull();
    expect(screen.getAllByTestId("station-map-item")).toHaveLength(10);
  });

  test("destroys the map when it reports an error before mountStationsMap returns", async () => {
    // Arrange
    const destroy = vi.fn();
    const mountStationsMap = vi.fn((options: { onError: () => void }): StationsMapHandle => {
      options.onError();
      return { update: vi.fn(), destroy };
    });
    const loadCanvas = vi.fn(async () => ({ mountStationsMap }));
    render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={okFetch()}
        now={now}
        loadCanvas={loadCanvas}
      />,
    );
    await screen.findByText("Posadas");

    // Act
    await act(async () => {
      MockIntersectionObserver.triggerIntersect(true);
      await flushPendingWork();
    });

    // Assert
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("stations-map-canvas")).toBeNull();
  });

  test("shows unavailable copy and no map container when data fetch fails, keeping footer", async () => {
    // Arrange
    const failingFetch: FetchLike = async () => new Response("error", { status: 502 });

    // Act
    render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={failingFetch}
        now={now}
        loadCanvas={vi.fn()}
      />,
    );

    // Assert
    expect(await screen.findByText(STATIONS_MAP_UNAVAILABLE_TEXT)).toBeTruthy();
    expect(screen.queryByTestId("stations-map-canvas")).toBeNull();
    expect(screen.getByText(STATIONS_MAP_FOOTER_TEXT)).toBeTruthy();
    const link = screen.getByRole("link", { name: /alerta\.ina\.gob\.ar/i });
    expect(link.getAttribute("href")).toBe(`${INA_ORIGIN}/`);
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  test("configures AttributionControl with customAttribution and cleans up map + aborts fetch on unmount", async () => {
    // Arrange
    const pending = deferredResponse();
    let capturedSignal: AbortSignal | null | undefined;
    const slowFetch: FetchLike = async (_url, init) => {
      capturedSignal = init?.signal;
      return pending.promise;
    };

    const { unmount: unmountSlow } = render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={slowFetch}
        now={now}
        loadCanvas={vi.fn()}
      />,
    );

    // Act: unmount while fetching
    unmountSlow();
    expect(capturedSignal?.aborted).toBe(true);

    // Arrange mounted canvas cleanup
    const loadRealCanvas = async () => await import("./stations-map-canvas");
    const { unmount } = render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={okFetch()}
        now={now}
        loadCanvas={loadRealCanvas}
      />,
    );
    await screen.findByText("Posadas");

    await act(async () => {
      MockIntersectionObserver.triggerIntersect(true);
      await flushPendingWork();
    });

    // Assert AttributionControl
    await waitFor(() => {
      expect(mapLibreMockState.attributionCalls).toContainEqual({
        compact: false,
        customAttribution: STATIONS_MAP_ATTRIBUTION,
      });
    });

    // Act: unmount
    unmount();
    expect(mapLibreMockState.removed).toBe(1);
  });

  test("mountStationsMap calls onError before load but ignores errors after load", () => {
    // Arrange
    const container = document.createElement("div");
    const onErrorBeforeLoad = vi.fn();
    const handle1 = mountStationsMap({
      container,
      items: [],
      onError: onErrorBeforeLoad,
    });

    // Act
    mapLibreMockState.onErrorHandler?.();

    // Assert
    expect(onErrorBeforeLoad).toHaveBeenCalledTimes(1);
    handle1?.destroy();

    // Arrange
    const onErrorAfterLoad = vi.fn();
    const handle2 = mountStationsMap({
      container,
      items: [],
      onError: onErrorAfterLoad,
    });

    // Act
    mapLibreMockState.onLoadHandler?.();
    mapLibreMockState.onErrorHandler?.();

    // Assert
    expect(onErrorAfterLoad).not.toHaveBeenCalled();
    handle2?.destroy();
  });

  test("defaults to browserFetch when fetch prop is omitted (no Illegal invocation on globalThis.fetch)", async () => {
    // Arrange
    const calledUrls: string[] = [];
    const body = JSON.stringify(buildTenStationsPayload());
    function nativeLikeFetch(this: unknown, input: RequestInfo | URL): Promise<Response> {
      if (this !== undefined && this !== globalThis) {
        throw new TypeError("Illegal invocation");
      }
      calledUrls.push(String(input));
      return Promise.resolve(
        new Response(body, {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    }
    vi.stubGlobal("fetch", nativeLikeFetch);

    // Act
    render(<RiverStationsMap city={requireCity("corrientes")} now={now} loadCanvas={vi.fn()} />);

    // Assert
    await screen.findByText("Posadas");
    expect(calledUrls).toHaveLength(1);
    expect(calledUrls[0]).toContain(INA_STATIONS_API_PATH);
  });

  test("sets MapLibre worker URL to a string before constructing Map", () => {
    // Arrange
    const container = document.createElement("div");

    // Act
    const handle = mountStationsMap({
      container,
      items: [],
      onError: vi.fn(),
    });

    // Assert
    expect(mapLibreMockState.workerUrls.length).toBeGreaterThanOrEqual(1);
    expect(typeof mapLibreMockState.workerUrls[0]).toBe("string");
    expect(mapLibreMockState.workerUrls[0]?.length).toBeGreaterThan(0);
    const workerIdx = mapLibreMockState.callOrder.indexOf("setWorkerUrl");
    const mapIdx = mapLibreMockState.callOrder.indexOf("Map");
    expect(workerIdx).toBeGreaterThanOrEqual(0);
    expect(mapIdx).toBeGreaterThan(workerIdx);
    handle?.destroy();
  });

  test("one finger or the plain wheel scrolls the page, and the map says how to move it in Spanish", () => {
    // Arrange
    const container = document.createElement("div");

    // Act
    const handle = mountStationsMap({ container, items: [], onError: vi.fn() });

    // Assert
    const options = mapLibreMockState.mapOptions.at(-1);
    expect(options?.cooperativeGestures).toBe(true);
    expect(options?.locale).toBe(STATIONS_MAP_LOCALE);
    handle?.destroy();
  });

  test("the map is not hidden from a screen reader, since it takes keyboard focus", async () => {
    // Arrange
    const loadCanvas = vi.fn(async () => ({
      mountStationsMap: (): StationsMapHandle => ({ update: vi.fn(), destroy: vi.fn() }),
    }));
    render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={okFetch()}
        now={now}
        loadCanvas={loadCanvas}
      />,
    );
    await screen.findByText("Posadas");

    // Act
    await act(async () => {
      MockIntersectionObserver.triggerIntersect(true);
      await flushPendingWork();
    });

    // Assert
    expect(screen.getByTestId("stations-map-canvas").hasAttribute("aria-hidden")).toBe(false);
  });

  test("selects clicked station card, sets aria-pressed, and unhighlights previous card", async () => {
    // Arrange
    render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={okFetch()}
        now={now}
        loadCanvas={vi.fn()}
      />,
    );
    await screen.findAllByTestId("station-map-item");

    // Act: click Goya
    const goyaCard = findCardBySlug("goya");
    fireEvent.click(within(goyaCard).getByRole("button"));

    // Assert: Goya highlighted, Corrientes unhighlighted but keeps aria-current="location"
    const corrientesCard = findCardBySlug("corrientes");
    expect(goyaCard.getAttribute("data-highlighted")).toBe("true");
    expect(goyaCard.className).toContain("stations-map-item-highlighted");
    expect(within(goyaCard).getByRole("button").getAttribute("aria-pressed")).toBe("true");
    expect(goyaCard.getAttribute("aria-current")).toBeNull();
    expect(corrientesCard.getAttribute("data-highlighted")).toBe("false");
    expect(within(corrientesCard).getByRole("button").getAttribute("aria-pressed")).toBe("false");
    expect(corrientesCard.getAttribute("aria-current")).toBe("location");
    expect(highlightedCards()).toHaveLength(1);

    // Act: click Posadas
    const posadasCard = findCardBySlug("posadas");
    fireEvent.click(within(posadasCard).getByRole("button"));

    // Assert: only Posadas highlighted, Corrientes still has aria-current="location"
    expect(posadasCard.getAttribute("data-highlighted")).toBe("true");
    expect(within(posadasCard).getByRole("button").getAttribute("aria-pressed")).toBe("true");
    expect(posadasCard.getAttribute("aria-current")).toBeNull();
    expect(goyaCard.getAttribute("data-highlighted")).toBe("false");
    expect(corrientesCard.getAttribute("aria-current")).toBe("location");
    expect(highlightedCards()).toHaveLength(1);
  });

  test("updates map canvas highlight when a station card is clicked", async () => {
    // Arrange
    const update = vi.fn();
    const mountStationsMap = vi.fn((): StationsMapHandle => ({ update, destroy: vi.fn() }));
    const loadCanvas = vi.fn(async () => ({ mountStationsMap }));

    render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={okFetch()}
        now={now}
        loadCanvas={loadCanvas}
      />,
    );
    await screen.findAllByTestId("station-map-item");
    await act(async () => {
      MockIntersectionObserver.triggerIntersect(true);
      await flushPendingWork();
    });

    // Act
    fireEvent.click(within(findCardBySlug("goya")).getByRole("button"));

    // Assert
    expect(update).toHaveBeenCalled();
    const updatedItems = update.mock.calls.at(-1)?.[0] as
      | ReadonlyArray<{ slug: string; highlighted: boolean }>
      | undefined;
    expect(updatedItems?.filter((item) => item.highlighted).map((item) => item.slug)).toEqual([
      "goya",
    ]);
  });

  test("highlights matching card and updates map when a marker is selected from the canvas", async () => {
    // Arrange
    let capturedOnSelect: ((slug: string) => void) | undefined;
    const update = vi.fn();
    const mockMount = vi.fn(
      (options: Parameters<typeof mountStationsMap>[0]): StationsMapHandle => {
        capturedOnSelect = options.onSelect;
        return { update, destroy: vi.fn() };
      },
    );
    const loadCanvas = vi.fn(async () => ({ mountStationsMap: mockMount }));

    render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={okFetch()}
        now={now}
        loadCanvas={loadCanvas}
      />,
    );
    await screen.findAllByTestId("station-map-item");
    await act(async () => {
      MockIntersectionObserver.triggerIntersect(true);
      await flushPendingWork();
    });

    // Act
    expect(capturedOnSelect).toBeTypeOf("function");
    await act(async () => {
      capturedOnSelect?.("formosa");
    });

    // Assert
    expect(findCardBySlug("formosa").getAttribute("data-highlighted")).toBe("true");
    expect(findCardBySlug("corrientes").getAttribute("data-highlighted")).toBe("false");
    const updatedItems = update.mock.calls.at(-1)?.[0] as
      | ReadonlyArray<{ slug: string; highlighted: boolean }>
      | undefined;
    expect(updatedItems?.filter((item) => item.highlighted).map((item) => item.slug)).toEqual([
      "formosa",
    ]);
  });

  test("renders Goya card status label on its own second line via layout CSS", async () => {
    // Arrange
    const css = readFileSync(`${process.cwd()}/src/app/globals.css`, "utf8");
    render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={okFetch()}
        now={now}
        loadCanvas={vi.fn()}
      />,
    );
    await screen.findAllByTestId("station-map-item");

    // Act
    const goyaCard = findCardBySlug("goya");
    const statusEl = goyaCard.querySelector(".stations-map-status");
    const statusRule = extractCssRule(css, ".stations-map-status");

    // Assert
    expect(statusEl).not.toBeNull();
    expect(statusEl?.textContent).toBe("Debajo del nivel de alerta");
    expect(statusRule).toMatch(
      /flex-basis:\s*100%|width:\s*100%|flex:\s*\d+\s+\d+\s+100%|grid-column:\s*1\s*\/\s*-1/,
    );
  });

  test("renders trend icons for up/down/steady, '--' with 'Sin dato' for null, and omits indicator when undefined", async () => {
    // Arrange
    const payload = buildTenStationsPayload();
    const trendsBySlug: Record<string, "up" | "down" | "steady" | null> = {
      posadas: "up",
      ituzaingo: "down",
      itati: "steady",
      "paso-de-la-patria": null,
    };
    payload.stations = payload.stations.map((station) =>
      station.slug in trendsBySlug ? { ...station, trend: trendsBySlug[station.slug] } : station,
    );
    const fetchWithTrends: FetchLike = async () =>
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "content-type": "application/json" },
      });

    render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={fetchWithTrends}
        now={now}
        loadCanvas={vi.fn()}
      />,
    );
    await screen.findAllByTestId("station-map-item");

    // Act / Assert
    expect(within(findCardBySlug("posadas")).getByRole("img", { name: "Sube" })).toBeTruthy();
    expect(within(findCardBySlug("ituzaingo")).getByRole("img", { name: "Baja" })).toBeTruthy();
    expect(within(findCardBySlug("itati")).getByRole("img", { name: "Estacionado" })).toBeTruthy();

    const pasoCard = findCardBySlug("paso-de-la-patria");
    const pasoIndicator = within(pasoCard).getByRole("img", { name: "Sin dato" });
    expect(pasoIndicator.textContent).toBe("--");
    expect(pasoCard.querySelector("svg")).toBeNull();

    const corrientesCard = findCardBySlug("corrientes");
    expect(within(corrientesCard).queryByRole("img")).toBeNull();
    expect(corrientesCard.textContent).not.toContain("--");
  });

  test("renders a legend with Sube, Baja, Estacionado, and Sin dato items", async () => {
    // Arrange
    render(
      <RiverStationsMap
        city={requireCity("corrientes")}
        fetch={okFetch()}
        now={now}
        loadCanvas={vi.fn()}
      />,
    );
    await screen.findAllByTestId("station-map-item");

    // Act
    const legend = screen.getByTestId("stations-map-legend");

    // Assert
    expect(within(legend).getByText("Sube")).toBeTruthy();
    expect(within(legend).getByText("Baja")).toBeTruthy();
    expect(within(legend).getByText("Estacionado")).toBeTruthy();
    expect(within(legend).getByText("Sin dato")).toBeTruthy();
    expect(within(legend).getByText("--").getAttribute("aria-hidden")).toBe("true");
    expect(legend.querySelectorAll("svg")).toHaveLength(3);
  });

  test("incrementing refreshTick updates the mounted canvas in place without remounting and preserves selected station", async () => {
    // Arrange
    const update = vi.fn();
    const destroy = vi.fn();
    const mountStationsMap = vi.fn((): StationsMapHandle => ({ update, destroy }));
    const loadCanvas = vi.fn(async () => ({ mountStationsMap }));
    const city = requireCity("corrientes");
    const updatedPayload = buildTenStationsPayload();
    const posadas = updatedPayload.stations.find((s) => s.slug === "posadas");
    if (posadas !== undefined && posadas.latest !== null) {
      posadas.latest = { meters: 3.75, observedAt: "2026-11-28T14:00:00.000Z" };
    }
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      const body =
        calls === 1 ? JSON.stringify(buildTenStationsPayload()) : JSON.stringify(updatedPayload);
      return new Response(body, {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };
    const { rerender } = render(
      <RiverStationsMap
        city={city}
        fetch={fetch}
        now={now}
        loadCanvas={loadCanvas}
        refreshTick={0}
      />,
    );
    await screen.findByText("Posadas");
    await act(async () => {
      MockIntersectionObserver.triggerIntersect(true);
      await flushPendingWork();
    });
    expect(mountStationsMap).toHaveBeenCalledTimes(1);

    // Act: select Posadas and trigger refresh
    fireEvent.click(within(findCardBySlug("posadas")).getByRole("button"));
    expect(findCardBySlug("posadas").getAttribute("data-highlighted")).toBe("true");
    update.mockClear();
    rerender(
      <RiverStationsMap
        city={city}
        fetch={fetch}
        now={now}
        loadCanvas={loadCanvas}
        refreshTick={1}
      />,
    );

    // Assert: updated in place without remounting and Posadas stays highlighted
    await waitFor(() => {
      expect(calls).toBe(2);
      expect(findCardBySlug("posadas").textContent).toContain("3,75");
      expect(update).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            slug: "posadas",
            heightText: expect.stringContaining("3,75"),
            highlighted: true,
          }),
        ]),
      );
    });
    expect(mountStationsMap).toHaveBeenCalledTimes(1);
    expect(destroy).not.toHaveBeenCalled();
    expect(findCardBySlug("posadas").getAttribute("data-highlighted")).toBe("true");
  });

  test("recovers from initial unavailable state on refreshTick and re-evaluates staleness when a subsequent refresh fails", async () => {
    // Arrange
    const city = requireCity("corrientes");
    const loadCanvas = vi.fn();
    let currentNow = NOW;
    const nowFn = () => currentNow;
    const failureGate = deferredResponse();
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        return new Response("error", { status: 500 });
      }
      if (calls === 2) {
        return new Response(JSON.stringify(buildTenStationsPayload()), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return await failureGate.promise;
    };
    const { rerender } = render(
      <RiverStationsMap
        city={city}
        fetch={fetch}
        now={nowFn}
        loadCanvas={loadCanvas}
        refreshTick={0}
      />,
    );
    expect(await screen.findByText(STATIONS_MAP_UNAVAILABLE_TEXT)).toBeTruthy();

    // Act: recover on refreshTick 1
    rerender(
      <RiverStationsMap
        city={city}
        fetch={fetch}
        now={nowFn}
        loadCanvas={loadCanvas}
        refreshTick={1}
      />,
    );
    await screen.findByText("Posadas");
    expect(screen.queryByText(STATIONS_MAP_UNAVAILABLE_TEXT)).toBeNull();
    expect(findCardBySlug("posadas").getAttribute("data-tone")).not.toBe("stale");

    // Act: advance clock past 40-hour staleness threshold and fail refreshTick 2
    currentNow = new Date(NOW.getTime() + HOURS_PAST_STALE_THRESHOLD * MS_PER_HOUR);
    rerender(
      <RiverStationsMap
        city={city}
        fetch={fetch}
        now={nowFn}
        loadCanvas={loadCanvas}
        refreshTick={2}
      />,
    );
    expect(calls).toBe(3);
    await act(async () => {
      failureGate.resolve(new Response("error", { status: 500 }));
      await flushPendingWork();
    });

    // Assert: stations stay rendered and transition to stale
    expect(calls).toBe(3);
    expect(screen.queryByText(STATIONS_MAP_UNAVAILABLE_TEXT)).toBeNull();
    expect(findCardBySlug("posadas").getAttribute("data-tone")).toBe("stale");
  });
});

const HOURS_PAST_STALE_THRESHOLD = 48;

function findCardBySlug(slug: string): HTMLElement {
  const match = screen
    .getAllByTestId("station-map-item")
    .find((el) => el.getAttribute("data-slug") === slug);
  if (match === undefined) {
    throw new Error(`Station card not found: ${slug}`);
  }
  return match;
}

function highlightedCards(): HTMLElement[] {
  return screen
    .getAllByTestId("station-map-item")
    .filter((el) => el.getAttribute("data-highlighted") === "true");
}

function extractCssRule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matches = [...css.matchAll(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, "g"))];
  return matches.map((m) => m[1] ?? "").join("\n");
}
