"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { browserFetch, defaultNow } from "../lib/browser-defaults";
import {
  STATIONS_MAP_FOOTER_TEXT,
  STATIONS_MAP_INA_LINK_URL,
  STATIONS_MAP_TITLE,
} from "../lib/constants";
import { buildStationMapItems, type StationMapItem } from "../lib/ina-stations";
import { type InaStationsLoadResult, runInaStationsLoad } from "../lib/load-ina-stations";
import type { City, FetchLike } from "../lib/types";
import type { mountStationsMap, StationsMapHandle } from "./stations-map-canvas";

export type RiverStationsMapProps = {
  city: City;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
  loadCanvas?: () => Promise<{ mountStationsMap: typeof mountStationsMap }>;
};

type PanelState = { kind: "loading" } | InaStationsLoadResult;

const defaultLoadCanvas = () => import("./stations-map-canvas");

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
  const [panel, setPanel] = useState<PanelState>({ kind: "loading" });
  const [selectedSlug, setSelectedSlug] = useState(props.city.slug);
  const [inView, setInView] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);

  useEffect(() => {
    setSelectedSlug(props.city.slug);
  }, [props.city.slug]);

  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<StationsMapHandle | null>(null);

  const fetchImpl = props.fetch ?? browserFetch;
  const nowFn = props.now ?? defaultNow;
  const loadCanvasFn = props.loadCanvas ?? defaultLoadCanvas;

  useEffect(() => {
    const controller = new AbortController();
    // Unmount cleanup aborts this request via controller.abort().
    void runInaStationsLoad({
      fetch: fetchImpl,
      signal: controller.signal,
      timeoutMs: props.timeoutMs,
      onView: setPanel,
    });
    return () => {
      controller.abort();
    };
  }, [fetchImpl, props.timeoutMs]);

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

  const items = useMemo(() => {
    if (panel.kind !== "ready") {
      return [];
    }
    return buildStationMapItems({
      stations: panel.stations,
      currentCitySlug: selectedSlug,
      now: nowFn(),
    });
  }, [panel, selectedSlug, nowFn]);

  useEffect(() => {
    if (!inView || panel.kind !== "ready" || items.length === 0 || mapFailed) {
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
        </>
      ) : null}
      <footer className="stations-map-footer">
        <p className="stations-map-footer-text">{STATIONS_MAP_FOOTER_TEXT}</p>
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
