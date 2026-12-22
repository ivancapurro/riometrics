import {
  AttributionControl,
  type ExpressionSpecification,
  type GeoJSONSource,
  type MapLayerMouseEvent,
  Map as MapLibreMap,
  Popup,
  setWorkerUrl,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  OPENFREEMAP_POSITRON_STYLE_URL,
  STATIONS_MAP_ATTRIBUTION,
  STATIONS_MAP_LOCALE,
} from "../lib/constants";
import type { StationMapItem } from "../lib/ina-stations";

export type StationsMapHandle = {
  update: (items: readonly StationMapItem[]) => void;
  destroy: () => void;
};

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());

const SOURCE_ID = "ina-stations";
const HIGHLIGHT_LAYER_ID = "ina-stations-highlight";
const CIRCLE_LAYER_ID = "ina-stations-circles";
const FIT_BOUNDS_PADDING = { top: 32, right: 32, bottom: 64, left: 32 };
const FIT_BOUNDS_MAX_ZOOM = 9;
const HIGHLIGHT_RADIUS_PX = 11;
const HIGHLIGHT_STROKE_PX = 3;
const CIRCLE_RADIUS_PX = 7;
const CIRCLE_STROKE_PX = 2;

const COLOR_INK = "#154a5c";
const COLOR_AMBER = "#8a4f00";
const COLOR_RED = "#9b1c1c";
const COLOR_FRAME = "#7a8f9a";
const COLOR_SHEET = "#f7fafb";

type MapPalette = {
  ink: string;
  amber: string;
  red: string;
  frame: string;
  sheet: string;
};

function resolveMapPalette(container: HTMLElement): MapPalette {
  const styles = typeof getComputedStyle === "function" ? getComputedStyle(container) : null;
  const readVar = (name: string, fallback: string) =>
    styles?.getPropertyValue(name).trim() || fallback;
  return {
    ink: readVar("--color-ink", COLOR_INK),
    amber: readVar("--color-amber", COLOR_AMBER),
    red: readVar("--color-red", COLOR_RED),
    frame: readVar("--color-frame", COLOR_FRAME),
    sheet: readVar("--color-sheet", COLOR_SHEET),
  };
}

function toneColorExpression(palette: MapPalette): ExpressionSpecification {
  return [
    "match",
    ["get", "tone"],
    "below",
    palette.ink,
    "nolevels",
    palette.ink,
    "alert",
    palette.amber,
    "evacuation",
    palette.red,
    palette.frame,
  ];
}

type StationFeatureProperties = {
  slug: string;
  name: string;
  tone: string;
  heightText: string;
  timeText: string;
  sourceLabel: string;
  highlighted: boolean;
};

type StationGeoJson = {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    geometry: { type: "Point"; coordinates: [number, number] };
    properties: StationFeatureProperties;
  }>;
};

function toGeoJson(items: readonly StationMapItem[]): StationGeoJson {
  return {
    type: "FeatureCollection",
    features: items.map((item) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [item.lon, item.lat] },
      properties: {
        slug: item.slug,
        name: item.name,
        tone: item.tone,
        heightText: item.heightText,
        timeText: item.timeText ?? "",
        sourceLabel: item.sourceLabel,
        highlighted: item.highlighted,
      },
    })),
  };
}

function buildPopupElement(props: Record<string, unknown>): HTMLElement {
  const root = document.createElement("div");
  root.className = "stations-map-popup";

  const title = document.createElement("strong");
  title.textContent = typeof props.name === "string" ? props.name : "";
  root.appendChild(title);

  const height = document.createElement("div");
  height.textContent = typeof props.heightText === "string" ? props.heightText : "";
  root.appendChild(height);

  const meta = document.createElement("div");
  const time =
    typeof props.timeText === "string" && props.timeText.length > 0 ? props.timeText : null;
  const source = typeof props.sourceLabel === "string" ? props.sourceLabel : "";
  meta.textContent = time === null ? source : `${source} · ${time}`;
  root.appendChild(meta);

  return root;
}

function fitToStations(map: MapLibreMap, items: readonly StationMapItem[]): void {
  const first = items[0];
  if (first === undefined) {
    return;
  }
  let minLon = first.lon;
  let maxLon = first.lon;
  let minLat = first.lat;
  let maxLat = first.lat;
  for (const item of items) {
    minLon = Math.min(minLon, item.lon);
    maxLon = Math.max(maxLon, item.lon);
    minLat = Math.min(minLat, item.lat);
    maxLat = Math.max(maxLat, item.lat);
  }
  map.fitBounds(
    [
      [minLon, minLat],
      [maxLon, maxLat],
    ],
    { padding: FIT_BOUNDS_PADDING, maxZoom: FIT_BOUNDS_MAX_ZOOM, duration: 0 },
  );
}

function attachStationLayers(
  map: MapLibreMap,
  items: readonly StationMapItem[],
  palette: MapPalette,
): void {
  map.addSource(SOURCE_ID, { type: "geojson", data: toGeoJson(items) });
  map.addLayer({
    id: HIGHLIGHT_LAYER_ID,
    type: "circle",
    source: SOURCE_ID,
    filter: ["==", ["get", "highlighted"], true],
    paint: {
      "circle-radius": HIGHLIGHT_RADIUS_PX,
      "circle-color": "transparent",
      "circle-stroke-width": HIGHLIGHT_STROKE_PX,
      "circle-stroke-color": palette.ink,
    },
  });
  map.addLayer({
    id: CIRCLE_LAYER_ID,
    type: "circle",
    source: SOURCE_ID,
    paint: {
      "circle-radius": CIRCLE_RADIUS_PX,
      "circle-color": toneColorExpression(palette),
      "circle-stroke-width": CIRCLE_STROKE_PX,
      "circle-stroke-color": palette.sheet,
    },
  });
}

function attachInteractions(map: MapLibreMap, onSelect?: (slug: string) => void): void {
  map.on("click", CIRCLE_LAYER_ID, (event: MapLayerMouseEvent) => {
    const feature = event.features?.[0];
    if (feature?.geometry.type !== "Point") {
      return;
    }
    const [lon, lat] = feature.geometry.coordinates;
    if (lon === undefined || lat === undefined) {
      return;
    }
    const slug = feature.properties?.slug;
    if (typeof slug === "string" && slug.length > 0) {
      onSelect?.(slug);
    }
    new Popup({ closeButton: true })
      .setLngLat([lon, lat])
      .setDOMContent(buildPopupElement(feature.properties ?? {}))
      .addTo(map);
  });
  map.on("mouseenter", CIRCLE_LAYER_ID, () => {
    map.getCanvas().style.cursor = "pointer";
  });
  map.on("mouseleave", CIRCLE_LAYER_ID, () => {
    map.getCanvas().style.cursor = "";
  });
}

export function mountStationsMap(options: {
  container: HTMLElement;
  items: readonly StationMapItem[];
  onError: () => void;
  onSelect?: (slug: string) => void;
}): StationsMapHandle | null {
  let map: MapLibreMap;
  try {
    map = new MapLibreMap({
      container: options.container,
      style: OPENFREEMAP_POSITRON_STYLE_URL,
      attributionControl: false,
      cooperativeGestures: true,
      locale: STATIONS_MAP_LOCALE,
    });
  } catch {
    options.onError();
    return null;
  }

  const palette = resolveMapPalette(options.container);
  let currentItems = options.items;
  map.addControl(
    new AttributionControl({
      compact: false,
      customAttribution: STATIONS_MAP_ATTRIBUTION,
    }),
  );
  let loaded = false;
  map.on("error", () => {
    if (!loaded) {
      options.onError();
    }
  });
  map.on("load", () => {
    loaded = true;
    attachStationLayers(map, currentItems, palette);
    attachInteractions(map, options.onSelect);
    fitToStations(map, currentItems);
  });

  return {
    update: (nextItems) => {
      currentItems = nextItems;
      const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
      // Fire-and-forget: synchronous update() callback triggers MapLibre worker refresh.
      void source?.setData(toGeoJson(nextItems));
    },
    destroy: () => {
      map.remove();
    },
  };
}
