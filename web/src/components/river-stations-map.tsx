"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { browserFetch, defaultNow } from "../lib/browser-defaults";
import {
  STATIONS_MAP_INA_LINK_URL,
  STATIONS_MAP_NO_DATA_TEXT,
  STATIONS_MAP_TITLE,
  STATIONS_MAP_TREND_DOWN_LABEL,
  STATIONS_MAP_TREND_NO_DATA_MARK,
  STATIONS_MAP_TREND_STEADY_LABEL,
  STATIONS_MAP_TREND_UP_LABEL,
} from "../lib/constants";
import { type CurrentReadingState, NO_CURRENT_READING } from "../lib/current-reading";
import {
  buildStationMapItems,
  type InaStationTrend,
  type StationMapItem,
  stationsMapFooterText,
  withCityReading,
} from "../lib/ina-stations";
import { type InaStationsLoadResult, runInaStationsLoad } from "../lib/load-ina-stations";
import type { City, FetchLike } from "../lib/types";
import type { mountStationsMap, StationsMapHandle } from "./stations-map-canvas";
import { keepReadyOnRefresh, useRefreshQueue } from "./use-auto-refresh";

export type RiverStationsMapProps = {
  city: City;
  current?: CurrentReadingState;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
  loadCanvas?: () => Promise<{ mountStationsMap: typeof mountStationsMap }>;
  refreshTick?: number;
};

type PanelState = { kind: "loading" } | InaStationsLoadResult;
type StationsMapState = {
  panel: PanelState;
  checkedAt: Date;
};

const INA_STATIONS_SCOPE_KEY = "ina-stations";
const defaultLoadCanvas = () => import("./stations-map-canvas");

const TREND_ICON_PATHS: Record<InaStationTrend, string> = {
  up: "M8 13V3M3.5 7.5 8 3l4.5 4.5",
  down: "M8 3v10M3.5 8.5 8 13l4.5-4.5",
  steady: "M3 8h10",
};

const TREND_LABELS: Record<InaStationTrend, string> = {
  up: STATIONS_MAP_TREND_UP_LABEL,
  down: STATIONS_MAP_TREND_DOWN_LABEL,
  steady: STATIONS_MAP_TREND_STEADY_LABEL,
};

const TREND_ORDER: readonly InaStationTrend[] = ["up", "down", "steady"];

function TrendIcon({ trend, label }: { trend: InaStationTrend; label?: string }) {
  return (
    <svg
      className={`stations-map-trend stations-map-trend-${trend}`}
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label === undefined ? undefined : "img"}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
    >
      <path d={TREND_ICON_PATHS[trend]} />
    </svg>
  );
}

function StationTrendIndicator({
  trend,
  label,
}: {
  trend: InaStationTrend | null | undefined;
  label?: string;
}) {
  if (trend === undefined) {
    return null;
  }
  if (trend === null) {
    if (label === undefined) {
      return (
        <span className="stations-map-trend stations-map-trend-nodata" aria-hidden="true">
          {STATIONS_MAP_TREND_NO_DATA_MARK}
        </span>
      );
    }
    return (
      <span className="stations-map-trend stations-map-trend-nodata" role="img" aria-label={label}>
        {STATIONS_MAP_TREND_NO_DATA_MARK}
      </span>
    );
  }
  return <TrendIcon trend={trend} label={label} />;
}

function StationsMapLegend() {
  return (
    <div className="stations-map-legend" data-testid="stations-map-legend">
      {TREND_ORDER.map((trend) => (
        <span key={trend} className="stations-map-legend-item">
          <TrendIcon trend={trend} />
          <span>{TREND_LABELS[trend]}</span>
        </span>
      ))}
      <span className="stations-map-legend-item">
        <StationTrendIndicator trend={null} />
        <span>{STATIONS_MAP_NO_DATA_TEXT}</span>
      </span>
    </div>
  );
}

function StationList({
  items,
  currentCitySlug,
  onSelect,
}: {
  items: readonly StationMapItem[];
  currentCitySlug: string;
  onSelect: (slug: string) => void;
}) {
  return (
    <ul className="stations-map-list">
      {items.map((item) => (
        <li
          key={item.slug}
          className={`stations-map-item${item.highlighted ? " stations-map-item-highlighted" : ""}`}
          data-testid="station-map-item"
          data-slug={item.slug}
          data-tone={item.tone}
          data-highlighted={item.highlighted ? "true" : "false"}
          aria-current={item.slug === currentCitySlug ? "location" : undefined}
        >
          <button
            type="button"
            className="stations-map-button"
            aria-pressed={item.highlighted}
            onClick={() => onSelect(item.slug)}
          >
            <span className={`stations-map-dot stations-map-dot-${item.tone}`} aria-hidden="true" />
            <span className="stations-map-name">{item.name}</span>
            <span className="stations-map-height">{item.heightText}</span>
            <StationTrendIndicator
              trend={item.trend}
              label={
                item.trend === undefined
                  ? undefined
                  : item.trend === null
                    ? STATIONS_MAP_NO_DATA_TEXT
                    : TREND_LABELS[item.trend]
              }
            />
            {item.timeText !== null ? (
              <span className="stations-map-time">{item.timeText}</span>
            ) : null}
            <span className="stations-map-status">{item.statusLabel}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function RiverStationsMap(props: RiverStationsMapProps) {
  const fetchImpl = props.fetch ?? browserFetch;
  const nowFn = props.now ?? defaultNow;
  const loadCanvasFn = props.loadCanvas ?? defaultLoadCanvas;
  const [state, setState] = useState<StationsMapState>(() => ({
    panel: { kind: "loading" },
    checkedAt: nowFn(),
  }));
  const [selectedSlug, setSelectedSlug] = useState(props.city.slug);
  const [inView, setInView] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);

  useEffect(() => {
    setSelectedSlug(props.city.slug);
  }, [props.city.slug]);

  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<StationsMapHandle | null>(null);
  const nowRef = useRef(nowFn);

  useEffect(() => {
    nowRef.current = nowFn;
  }, [nowFn]);

  const { loadKind, startLoad } = useRefreshQueue({
    scopeKey: INA_STATIONS_SCOPE_KEY,
    refreshTick: props.refreshTick,
  });

  useEffect(() => {
    return startLoad((signal) =>
      runInaStationsLoad({
        fetch: fetchImpl,
        signal,
        timeoutMs: props.timeoutMs,
        onView: (next) => {
          const checkedAt = nowRef.current();
          setState((current) => ({
            panel: keepReadyOnRefresh({ current: current.panel, next, loadKind }),
            checkedAt,
          }));
        },
      }),
    );
  }, [fetchImpl, loadKind, props.timeoutMs, startLoad]);

  useEffect(() => {
    const node = sectionRef.current;
    if (node === null || inView) {
      return;
    }
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        setInView(true);
      }
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, [inView]);

  const { panel, checkedAt } = state;
  const current = props.current ?? NO_CURRENT_READING;
  const citySlug = props.city.slug;

  const items = useMemo(() => {
    if (panel.kind !== "ready") {
      return [];
    }
    return buildStationMapItems({
      stations: withCityReading({ stations: panel.stations, citySlug, current }),
      currentCitySlug: selectedSlug,
      now: checkedAt,
    });
  }, [panel, checkedAt, selectedSlug, citySlug, current]);

  useEffect(() => {
    if (panel.kind !== "ready") {
      handleRef.current?.destroy();
      handleRef.current = null;
      return;
    }
    if (!inView || items.length === 0 || mapFailed) {
      return;
    }
    if (handleRef.current !== null) {
      handleRef.current.update(items);
      return;
    }
    const container = canvasRef.current;
    if (container === null) {
      return;
    }
    let cancelled = false;
    let failedWhileMounting = false;
    function failMap() {
      failedWhileMounting = true;
      handleRef.current?.destroy();
      handleRef.current = null;
      setMapFailed(true);
    }
    async function mountCanvas(target: HTMLElement) {
      try {
        const mod = await loadCanvasFn();
        if (cancelled) {
          return;
        }
        const handle = mod.mountStationsMap({
          container: target,
          items,
          onError: failMap,
          onSelect: setSelectedSlug,
        });
        if (handle === null) {
          setMapFailed(true);
          return;
        }
        if (failedWhileMounting) {
          handle.destroy();
          return;
        }
        handleRef.current = handle;
      } catch {
        if (!cancelled) {
          setMapFailed(true);
        }
      }
    }
    // Unmount cleanup cancels via `cancelled` and destroys handleRef.
    void mountCanvas(container);
    return () => {
      cancelled = true;
    };
  }, [inView, panel.kind, items, mapFailed, loadCanvasFn]);

  useEffect(() => {
    return () => {
      handleRef.current?.destroy();
      handleRef.current = null;
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="river-stations-map"
      aria-labelledby="river-stations-map-title"
    >
      <h2 id="river-stations-map-title" className="river-stations-map-title">
        {STATIONS_MAP_TITLE}
      </h2>
      {panel.kind === "unavailable" ? (
        <p className="stations-map-unavailable">{panel.message}</p>
      ) : null}
      {panel.kind === "ready" ? (
        <>
          {!mapFailed ? (
            <div
              ref={canvasRef}
              className="stations-map-canvas"
              data-testid="stations-map-canvas"
              aria-hidden="true"
            />
          ) : null}
          <StationList items={items} currentCitySlug={props.city.slug} onSelect={setSelectedSlug} />
          <StationsMapLegend />
        </>
      ) : null}
      <footer className="stations-map-footer">
        <p className="stations-map-footer-text">
          {stationsMapFooterText({
            stations: panel.kind === "ready" ? panel.stations : [],
            city: props.city,
            current,
          })}
        </p>
        <a
          className="stations-map-footer-link"
          href={STATIONS_MAP_INA_LINK_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          alerta.ina.gob.ar
        </a>
      </footer>
    </section>
  );
}
