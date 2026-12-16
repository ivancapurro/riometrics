import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";
import { fromUrl } from "geotiff";
import jpeg from "jpeg-js";
import proj4 from "proj4";

const require = createRequire(import.meta.url);
const satelliteLayouts = require("../src/lib/satellite-layouts.json");

export const SATELLITE_IMAGE_WIDTH = 712;
export const SATELLITE_IMAGE_HEIGHT = 488;
export const SATELLITE_CLOUD_SAMPLE_WIDTH = 128;
export const SATELLITE_CLOUD_SAMPLE_HEIGHT = 88;
export const SATELLITE_TIMEOUT_MS = 15_000;
const COG_TIMEOUT_MS = 20_000;
const LATEST_LOOKBACK_DAYS = 90;
const SCENE_ATTEMPT_LIMIT = 6;
const NORMAL_HEIGHT_BAND_CM = 15;
const OVERVIEW_METERS = 80;
const JPEG_QUALITY = 80;
const JPEG_QUALITY_FLOOR = 50;
const JPEG_BYTE_LIMIT = 250_000;
const EARTH_SEARCH_URL = "https://earth-search.aws.element84.com/v1/search";
const SENTINEL_COLLECTION = "sentinel-2-l2a";
const SEARCH_PAGE_LIMIT = 3;
export const SATELLITE_WHITE_PIXEL_THRESHOLD = 0.25;
export const SCENE_CLOUD_COVER_LIMIT = 40;
export const CROP_NODATA_LIMIT = 0.05;
export const SCL_CLOUD_LIMIT = 0.05;
const SCL_CLOUD_SHADOW = 3;
const SCL_CLOUD_MEDIUM = 8;
const SCL_CLOUD_HIGH = 9;
const SCL_THIN_CIRRUS = 10;
const SCL_CLOUD_CLASSES = new Set([
  SCL_CLOUD_SHADOW,
  SCL_CLOUD_MEDIUM,
  SCL_CLOUD_HIGH,
  SCL_THIN_CIRRUS,
]);
const CROP_SAMPLE_COLUMNS = 4;
const CROP_SAMPLE_ROWS = 4;
export const SATELLITE_NORMAL_START_YEAR = 2015;
export const SATELLITE_NORMAL_END_YEAR = 2025;
export const SATELLITE_NORMAL_MONTHS = 12;
export const SATELLITE_REFERENCE_MONTH = 11;
const PNG_SIGNATURE = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CURRENT_FILE = fileURLToPath(import.meta.url);
const SCRIPT_DIR = dirname(CURRENT_FILE);
const WEB_ROOT = resolve(SCRIPT_DIR, "..");
const MANIFEST_PATH =
  process.env.SATELLITE_MANIFEST_PATH ?? join(WEB_ROOT, "src/lib/satellite-data.generated.json");
const PUBLIC_ROOT = process.env.SATELLITE_PUBLIC_ROOT ?? join(WEB_ROOT, "public");
const MONTH_NAMES_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

export const SATELLITE_LAYOUTS = satelliteLayouts;

export function getManifestPath() {
  return MANIFEST_PATH;
}

export function getPublicSatellitePath(imagePath) {
  return join(PUBLIC_ROOT, imagePath.replace(/^\//, ""));
}

export function formatDate(dateIso) {
  const [year, month, day] = dateIso.split("-");
  return `${day}/${month}/${year}`;
}

export function satelliteSummaryText(date, heightText, cloudy = false) {
  return `${date} · ${heightText}${cloudy ? " · con nubes" : ""}`;
}

export function monthLabel(month) {
  return MONTH_NAMES_ES[month - 1];
}

export function monthFromDate(dateIso) {
  return Number(dateIso.slice(5, 7));
}

export function localArtDateKey(instantIso) {
  const date = new Date(instantIso);
  date.setHours(date.getHours() - 3);
  return date.toISOString().slice(0, 10);
}

export function monthMedian(values) {
  if (values.length === 0) {
    throw new Error("Cannot compute a median from an empty set");
  }
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[middle];
  }
  return (sorted[middle - 1] + sorted[middle]) / 2;
}

export function medianByMonth(observations) {
  const grouped = new Map();
  for (const row of observations) {
    const month = monthFromDate(row.date);
    const current = grouped.get(month) ?? [];
    current.push(row.heightCm);
    grouped.set(month, current);
  }
  const medians = new Map();
  for (const [month, values] of grouped.entries()) {
    medians.set(month, Math.round(monthMedian(values)));
  }
  return medians;
}

export function cloudFractionFromPixels(pixels) {
  let white = 0;
  for (let index = 0; index < pixels.length; index += 3) {
    if (pixels[index] > 240 && pixels[index + 1] > 240 && pixels[index + 2] > 240) {
      white += 1;
    }
  }
  return white / (pixels.length / 3);
}

export function nodataFractionFromPixels(pixels) {
  let empty = 0;
  for (let index = 0; index < pixels.length; index += 3) {
    if (pixels[index] === 0 && pixels[index + 1] === 0 && pixels[index + 2] === 0) {
      empty += 1;
    }
  }
  return empty / (pixels.length / 3);
}

export function assessRgbPixels(pixels) {
  const cloudFraction = cloudFractionFromPixels(pixels);
  const nodataFraction = nodataFractionFromPixels(pixels);
  return {
    cloudFraction,
    nodataFraction,
    reason: cropRejectionReason(nodataFraction, cloudFraction),
  };
}

export function assessSclPixels(pixels) {
  let cloud = 0;
  for (let index = 0; index < pixels.length; index += 1) {
    if (SCL_CLOUD_CLASSES.has(pixels[index])) {
      cloud += 1;
    }
  }
  const cloudFraction = pixels.length === 0 ? 1 : cloud / pixels.length;
  return {
    cloudFraction,
    reason: cloudFraction > SCL_CLOUD_LIMIT ? "cloud" : null,
  };
}

function cropRejectionReason(nodataFraction, cloudFraction) {
  if (nodataFraction > CROP_NODATA_LIMIT) {
    return "nodata";
  }
  if (cloudFraction > SATELLITE_WHITE_PIXEL_THRESHOLD) {
    return "cloud";
  }
  return null;
}

export function listCoveringAcquisitions(items, bbox) {
  const points = cropSamplePoints(bbox);
  const covering = [];
  for (const acquisition of groupAcquisitions(items)) {
    const tiles = tilesCoveringPoints(acquisition.tiles, points);
    if (tiles === null) {
      continue;
    }
    covering.push({
      datatakeId: acquisition.datatakeId,
      datetime: acquisition.datetime,
      tiles,
    });
  }
  return covering;
}

export function chooseCoveringAcquisition(items, bbox) {
  return listCoveringAcquisitions(items, bbox)[0] ?? null;
}

function groupAcquisitions(items) {
  const groups = new Map();
  for (const item of items) {
    const current = groups.get(item.datatakeId) ?? [];
    current.push(item);
    groups.set(item.datatakeId, current);
  }
  const acquisitions = [];
  for (const [datatakeId, tiles] of groups) {
    const datetime = tiles
      .map((tile) => tile.datetime)
      .sort()
      .at(-1);
    acquisitions.push({ datatakeId, datetime, tiles });
  }
  acquisitions.sort((left, right) => {
    const byTime = right.datetime.localeCompare(left.datetime);
    if (byTime !== 0) {
      return byTime;
    }
    return left.datatakeId.localeCompare(right.datatakeId);
  });
  return acquisitions;
}

function tilesCoveringPoints(tiles, points) {
  const used = [];
  const seen = new Set();
  for (const point of points) {
    const tile = tiles.find(
      (candidate) =>
        candidate.cloudCover <= SCENE_CLOUD_COVER_LIMIT &&
        geometryContains(candidate.geometry, point),
    );
    if (tile === undefined) {
      return null;
    }
    if (!seen.has(tile.id)) {
      seen.add(tile.id);
      used.push(tile);
    }
  }
  used.sort((left, right) => left.id.localeCompare(right.id));
  return used;
}

function cropSamplePoints(bbox) {
  const points = [];
  for (let row = 0; row < CROP_SAMPLE_ROWS; row += 1) {
    for (let column = 0; column < CROP_SAMPLE_COLUMNS; column += 1) {
      const x = (column + 0.5) / CROP_SAMPLE_COLUMNS;
      const y = (row + 0.5) / CROP_SAMPLE_ROWS;
      points.push(samplePoint(bbox, x, y));
    }
  }
  const edge = 0.01;
  for (const x of [edge, 0.5, 1 - edge]) {
    points.push(samplePoint(bbox, x, edge));
    points.push(samplePoint(bbox, x, 1 - edge));
  }
  points.push(samplePoint(bbox, edge, 0.5));
  points.push(samplePoint(bbox, 1 - edge, 0.5));
  return points;
}

function samplePoint(bbox, x, y) {
  const west = Number(bbox.west);
  const east = Number(bbox.east);
  const south = Number(bbox.south);
  const north = Number(bbox.north);
  return {
    lon: west + x * (east - west),
    lat: south + y * (north - south),
  };
}

function geometryContains(geometry, point) {
  if (geometry?.type === "Polygon") {
    return ringContains(geometry.coordinates[0], point);
  }
  if (geometry?.type === "MultiPolygon") {
    return geometry.coordinates.some((polygon) => ringContains(polygon[0], point));
  }
  return false;
}

function ringContains(ring, point) {
  let inside = false;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
    const currentPoint = ring[index];
    const previousPoint = ring[previous];
    const crossesLatitude = currentPoint[1] > point.lat !== previousPoint[1] > point.lat;
    if (!crossesLatitude) {
      continue;
    }
    const longitude =
      ((previousPoint[0] - currentPoint[0]) * (point.lat - currentPoint[1])) /
        (previousPoint[1] - currentPoint[1]) +
      currentPoint[0];
    if (point.lon < longitude) {
      inside = !inside;
    }
  }
  return inside;
}

export function cloudFractionFromImageBytes(imageBytes) {
  const { pixels, width, height } = decodePngToRgb(imageBytes);
  const sampledPixels = scaleRgbImage(
    pixels,
    width,
    height,
    SATELLITE_CLOUD_SAMPLE_WIDTH,
    SATELLITE_CLOUD_SAMPLE_HEIGHT,
  );
  return cloudFractionFromPixels(sampledPixels);
}

export async function cloudFractionFromImageFile(imagePath) {
  const imageFile = resolve(imagePath);
  const imageBytes = await readFile(imageFile);
  return cloudFractionFromImageBytes(imageBytes);
}

export async function loadObservations(seriesId, endIso) {
  const url = new URL(`https://alerta.ina.gob.ar/a5/obs/puntual/series/${seriesId}/observaciones`);
  url.searchParams.set("timestart", "1996-01-01");
  url.searchParams.set("timeend", endIso);
  const response = await fetchWithTimeout(url.toString(), SATELLITE_TIMEOUT_MS);
  if (!response.ok) {
    throw new Error(`INA returned HTTP ${response.status} for series ${seriesId}`);
  }
  const payload = await response.json();
  if (!Array.isArray(payload)) {
    throw new Error(`INA series ${seriesId} payload must be an array`);
  }
  return payload.map(normalizeObservation).filter((row) => row !== null);
}

export function normalizeObservation(row) {
  if (row === null || typeof row !== "object") {
    return null;
  }
  const date = typeof row.timestart === "string" ? localArtDateKey(row.timestart) : null;
  const value = typeof row.valor === "number" && Number.isFinite(row.valor) ? row.valor : null;
  if (date === null || value === null) {
    return null;
  }
  return { date, heightCm: Math.round(value * 100) };
}

export function dailyHeightsByDate(observations) {
  const result = new Map();
  for (const observation of observations) {
    result.set(observation.date, observation.heightCm);
  }
  return result;
}

export function buildNormalCandidates({ heightsByDate, medianCm, month }) {
  const sameMonth = [];
  for (const [date, heightCm] of heightsByDate.entries()) {
    const currentMonth = monthFromDate(date);
    const year = Number(date.slice(0, 4));
    if (year < SATELLITE_NORMAL_START_YEAR || year > SATELLITE_NORMAL_END_YEAR) {
      continue;
    }
    if (Math.abs(heightCm - medianCm) > NORMAL_HEIGHT_BAND_CM) {
      continue;
    }
    if (currentMonth === month) {
      sameMonth.push({ date, heightCm });
    }
  }
  sameMonth.sort((left, right) => right.date.localeCompare(left.date));
  return { sameMonth };
}

export function rankNormalAcquisitions({ dates, medianCm }) {
  const inBand = dates.filter(
    (item) => Math.abs(item.heightCm - medianCm) <= NORMAL_HEIGHT_BAND_CM,
  );
  if (inBand.length > 0) {
    return [...inBand].sort(byNewestDate);
  }
  return [...dates].sort(byHeightThenNewest(medianCm));
}

function byNewestDate(left, right) {
  return right.dateIso.localeCompare(left.dateIso);
}

function byHeightThenNewest(medianCm) {
  return (left, right) => {
    const distance = Math.abs(left.heightCm - medianCm) - Math.abs(right.heightCm - medianCm);
    if (distance !== 0) {
      return distance;
    }
    return byNewestDate(left, right);
  };
}

export function chooseNormalCandidate(candidates) {
  if (candidates.sameMonth.length > 0) {
    return candidates.sameMonth[0];
  }
  return null;
}

export async function fetchWithTimeout(url, timeoutMs, init = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timeout);
  }
}

export function decodePngToRgb(bytes) {
  if (bytes.length < PNG_SIGNATURE.length) {
    throw new Error("PNG payload is too short");
  }
  for (let index = 0; index < PNG_SIGNATURE.length; index += 1) {
    if (bytes[index] !== PNG_SIGNATURE[index]) {
      throw new Error("Unsupported image format: expected PNG");
    }
  }

  let offset = PNG_SIGNATURE.length;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idatParts = [];

  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset);
    offset += 4;
    const type = bytes.toString("ascii", offset, offset + 4);
    offset += 4;
    const data = bytes.subarray(offset, offset + length);
    offset += length + 4;

    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
      continue;
    }
    if (type === "IDAT") {
      idatParts.push(data);
      continue;
    }
    if (type === "IEND") {
      break;
    }
  }

  if (width === 0 || height === 0) {
    throw new Error("PNG header is missing dimensions");
  }
  if (bitDepth !== 8) {
    throw new Error(`Unsupported PNG bit depth: ${bitDepth}`);
  }
  if (interlace !== 0) {
    throw new Error("Interlaced PNGs are not supported");
  }

  const channels = getPngChannelCount(colorType);
  const rowSize = width * channels;
  const inflated = inflateSync(Buffer.concat(idatParts));
  const expectedLength = height * (rowSize + 1);
  if (inflated.length < expectedLength) {
    throw new Error("PNG payload ended unexpectedly");
  }

  const rgb = Buffer.alloc(width * height * 3);
  const previousRow = Buffer.alloc(rowSize);
  const currentRow = Buffer.alloc(rowSize);
  let inputOffset = 0;

  for (let y = 0; y < height; y += 1) {
    const filterType = inflated[inputOffset];
    inputOffset += 1;
    for (let x = 0; x < rowSize; x += 1) {
      currentRow[x] = inflated[inputOffset + x];
    }
    inputOffset += rowSize;
    unfilterPngRow(currentRow, previousRow, channels, filterType);
    for (let pixel = 0; pixel < width; pixel += 1) {
      const source = pixel * channels;
      const target = (y * width + pixel) * 3;
      rgb[target] = currentRow[source];
      rgb[target + 1] = currentRow[source + 1];
      rgb[target + 2] = currentRow[source + 2];
    }
    previousRow.set(currentRow);
  }

  return { pixels: new Uint8Array(rgb), width, height };
}

export function scaleRgbImage(pixels, sourceWidth, sourceHeight, targetWidth, targetHeight) {
  const scaled = Buffer.alloc(targetWidth * targetHeight * 3);
  const xRatio = sourceWidth / targetWidth;
  const yRatio = sourceHeight / targetHeight;

  for (let targetY = 0; targetY < targetHeight; targetY += 1) {
    const sourceY = (targetY + 0.5) * yRatio - 0.5;
    const y0 = clamp(Math.floor(sourceY), 0, sourceHeight - 1);
    const y1 = clamp(y0 + 1, 0, sourceHeight - 1);
    const yBlend = sourceY - y0;
    for (let targetX = 0; targetX < targetWidth; targetX += 1) {
      const sourceX = (targetX + 0.5) * xRatio - 0.5;
      const x0 = clamp(Math.floor(sourceX), 0, sourceWidth - 1);
      const x1 = clamp(x0 + 1, 0, sourceWidth - 1);
      const xBlend = sourceX - x0;
      const targetIndex = (targetY * targetWidth + targetX) * 3;
      const topLeft = pixelAt(pixels, sourceWidth, x0, y0);
      const topRight = pixelAt(pixels, sourceWidth, x1, y0);
      const bottomLeft = pixelAt(pixels, sourceWidth, x0, y1);
      const bottomRight = pixelAt(pixels, sourceWidth, x1, y1);
      for (let channel = 0; channel < 3; channel += 1) {
        const top = topLeft[channel] + (topRight[channel] - topLeft[channel]) * xBlend;
        const bottom = bottomLeft[channel] + (bottomRight[channel] - bottomLeft[channel]) * xBlend;
        scaled[targetIndex + channel] = Math.round(top + (bottom - top) * yBlend);
      }
    }
  }

  return new Uint8Array(scaled);
}

export function findCandidateMonthEntries(observations, month, medianCm) {
  const heightsByDate = dailyHeightsByDate(observations);
  return buildNormalCandidates({ heightsByDate, month, medianCm });
}

export function manifestCityForLayout(layout) {
  return {
    slug: layout.slug,
    name: layout.name,
    placeLine: layout.placeLine,
    seriesId: layout.seriesId,
    bbox: layout.bbox,
    pins: layout.pins,
    riverLabelAt: layout.riverLabelAt,
    latest: null,
    normals: [],
  };
}

export async function writeManifest(manifest) {
  await mkdir(dirname(MANIFEST_PATH), { recursive: true });
  await writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
}

export async function main() {
  const sceneCache = createSceneCache();
  const todayIso = new Date().toISOString().slice(0, 10);
  const referenceMonth = monthFromDate(todayIso);
  const manifest = {
    referenceMonth,
    cities: SATELLITE_LAYOUTS.map(manifestCityForLayout),
  };

  const observationsBySlug = new Map();
  for (const layout of SATELLITE_LAYOUTS) {
    try {
      observationsBySlug.set(layout.slug, await loadObservations(layout.seriesId, todayIso));
    } catch (_error) {
      observationsBySlug.set(layout.slug, null);
    }
  }

  const nextCities = [];
  for (const layout of SATELLITE_LAYOUTS) {
    const city =
      manifest.cities.find((item) => item.slug === layout.slug) ?? manifestCityForLayout(layout);
    const observations = observationsBySlug.get(layout.slug);
    if (observations === null) {
      city.latest = null;
      city.normals = [];
      nextCities.push(city);
      continue;
    }

    const observedRows = observations;
    const heightsByDate = dailyHeightsByDate(observedRows);
    const medians = medianByMonth(
      observedRows.filter((row) => Number(row.date.slice(0, 4)) <= SATELLITE_NORMAL_END_YEAR),
    );
    const medianCm = medians.get(referenceMonth) ?? null;
    city.latest = await selectLatestReference({
      layout,
      heightsByDate,
      todayIso,
      cache: sceneCache,
    });
    city.normals =
      medianCm === null
        ? []
        : [
            await selectNormalReference({
              layout,
              heightsByDate,
              month: referenceMonth,
              medianCm,
              cache: sceneCache,
            }),
          ].filter((entry) => entry !== null);
    const latestDate = city.latest?.dateIso ?? "none";
    const normalDate = city.normals[0]?.dateIso ?? "none";
    console.log(`${layout.slug} latest ${latestDate} normal ${normalDate}`);

    nextCities.push(city);
  }

  manifest.referenceMonth = referenceMonth;
  manifest.cities = nextCities;
  await writeManifest(manifest);
}

async function selectNormalReference({ layout, heightsByDate, month, medianCm, cache }) {
  const imagePath = `/satelite/normal/${layout.slug}/${String(month).padStart(2, "0")}.jpg`;
  const dates = datedAcquisitions(
    await coveringAcquisitionsForMonth({ layout, month, cache }),
    heightsByDate,
  );
  const ranked = rankNormalAcquisitions({ dates, medianCm });
  const saved = await writeRankedCrop({
    layout,
    ranked,
    imagePath,
    cache,
    month,
    medianCm,
  });
  if (saved !== null || ranked.length === dates.length) {
    return saved;
  }
  const tried = new Set(ranked.map((item) => item.dateIso));
  return await writeRankedCrop({
    layout,
    ranked: rankNormalAcquisitions({
      dates: dates.filter((item) => !tried.has(item.dateIso)),
      medianCm,
    }),
    imagePath,
    cache,
    month,
    medianCm,
  });
}

async function coveringAcquisitionsForMonth({ layout, month, cache }) {
  const found = [];
  for (let year = SATELLITE_NORMAL_END_YEAR; year >= SATELLITE_NORMAL_START_YEAR; year -= 1) {
    const range = monthRange(year, month);
    const items = await scenesForRange(cache, { bbox: layout.bbox, ...range });
    found.push(...listCoveringAcquisitions(items, layout.bbox));
  }
  return found;
}

function monthRange(year, month) {
  const monthText = String(month).padStart(2, "0");
  const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  return { start: `${year}-${monthText}-01`, end };
}

function datedAcquisitions(acquisitions, heightsByDate) {
  const byDate = new Map();
  for (const acquisition of acquisitions) {
    const dateIso = localArtDateKey(acquisition.datetime);
    if (byDate.has(dateIso)) {
      continue;
    }
    const heightCm = heightsByDate.get(dateIso);
    if (heightCm === undefined) {
      continue;
    }
    byDate.set(dateIso, { ...acquisition, dateIso, heightCm });
  }
  return [...byDate.values()];
}

async function writeRankedCrop({ layout, ranked, imagePath, cache, month, medianCm }) {
  for (const acquisition of ranked.slice(0, SCENE_ATTEMPT_LIMIT)) {
    try {
      const bytes = await jpegForAcquisition(cache, layout.bbox, acquisition.tiles);
      if (bytes === null) {
        continue;
      }
      const publicPath = getPublicSatellitePath(imagePath);
      await mkdir(dirname(publicPath), { recursive: true });
      await writeFile(publicPath, bytes);
      return {
        month,
        medianCm,
        date: formatDate(acquisition.dateIso),
        dateIso: acquisition.dateIso,
        heightCm: acquisition.heightCm,
        imagePath,
      };
    } catch (error) {
      console.warn(
        `Sentinel crop failed for ${layout.slug} on ${acquisition.dateIso}:`,
        errorMessage(error),
      );
    }
  }
  return null;
}

export async function selectLatestReference({ layout, heightsByDate, todayIso, cache }) {
  const sceneCache = cache ?? createSceneCache();
  const imagePath = `/satelite/latest/${layout.slug}.jpg`;
  try {
    const items = await scenesForRange(sceneCache, {
      bbox: layout.bbox,
      start: isoDaysBefore(todayIso, LATEST_LOOKBACK_DAYS),
      end: todayIso,
    });
    return await firstUsableScene({
      layout,
      items,
      imagePath,
      cache: sceneCache,
      describe(acquisition) {
        const dateIso = localArtDateKey(acquisition.datetime);
        const heightCm = heightsByDate.get(dateIso);
        if (heightCm === undefined) {
          return null;
        }
        return {
          date: formatDate(dateIso),
          dateIso,
          heightCm,
          cloudy: false,
        };
      },
    });
  } catch (error) {
    console.warn(`Failed to refresh latest image for ${layout.slug}:`, errorMessage(error));
    return null;
  }
}

function createSceneCache() {
  return { searches: new Map(), crops: new Map() };
}

function isoDaysBefore(todayIso, days) {
  const day = new Date(`${todayIso}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - days);
  return day.toISOString().slice(0, 10);
}

function errorMessage(error) {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

async function scenesForRange(cache, range) {
  const { bbox, start, end } = range;
  const key = [bbox.west, bbox.south, bbox.east, bbox.north, start, end].join("|");
  const existing = cache.searches.get(key);
  if (existing !== undefined) {
    return await existing;
  }
  const pending = searchSentinelScenes(bbox, start, end).catch((error) => {
    console.warn(`Sentinel search failed for ${start}/${end}:`, errorMessage(error));
    return [];
  });
  cache.searches.set(key, pending);
  return await pending;
}

async function searchSentinelScenes(bbox, start, end) {
  const original = searchBody(bbox, start, end);
  let url = EARTH_SEARCH_URL;
  let body = original;
  const features = [];
  for (let page = 0; page < SEARCH_PAGE_LIMIT; page += 1) {
    const response = await fetchWithTimeout(url, SATELLITE_TIMEOUT_MS, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error(`Earth Search failed with HTTP ${response.status}`);
    }
    const payload = await readSearchPayload(response);
    features.push(...(payload.features ?? []));
    const matched = payload.context?.matched ?? features.length;
    const next = (payload.links ?? []).find((link) => link.rel === "next");
    if (features.length >= matched || next?.method !== "POST" || next.body === undefined) {
      break;
    }
    url = next.href;
    body = { ...original, ...next.body };
  }
  const items = [];
  for (const feature of features) {
    const item = sentinelItemFromFeature(feature);
    if (item !== null) {
      items.push(item);
    }
  }
  return items;
}

async function readSearchPayload(response) {
  try {
    return await response.json();
  } catch (error) {
    throw new Error(`Earth Search returned a body that is not JSON: ${error.name ?? "Error"}`);
  }
}

function searchBody(bbox, start, end) {
  return {
    collections: [SENTINEL_COLLECTION],
    bbox: [Number(bbox.west), Number(bbox.south), Number(bbox.east), Number(bbox.north)],
    datetime: `${start}T00:00:00Z/${end}T23:59:59Z`,
    query: { "eo:cloud_cover": { lt: SCENE_CLOUD_COVER_LIMIT } },
    sortby: [{ field: "properties.datetime", direction: "desc" }],
    limit: 100,
  };
}

function sentinelItemFromFeature(feature) {
  const properties = feature?.properties;
  const href = feature?.assets?.visual?.href;
  const sclHref = feature?.assets?.scl?.href;
  const cloudCover = properties?.["eo:cloud_cover"];
  const datatakeId = properties?.["s2:datatake_id"];
  const epsg = properties?.["proj:epsg"];
  if (
    typeof feature?.id !== "string" ||
    typeof properties?.datetime !== "string" ||
    typeof href !== "string" ||
    typeof sclHref !== "string" ||
    typeof cloudCover !== "number" ||
    typeof datatakeId !== "string" ||
    typeof epsg !== "number" ||
    feature.geometry == null
  ) {
    return null;
  }
  return {
    id: feature.id,
    datetime: properties.datetime,
    href,
    sclHref,
    cloudCover,
    datatakeId,
    epsg,
    geometry: feature.geometry,
  };
}

async function firstUsableScene({ layout, items, imagePath, cache, describe }) {
  const acquisitions = listCoveringAcquisitions(items, layout.bbox).slice(0, SCENE_ATTEMPT_LIMIT);
  for (const acquisition of acquisitions) {
    const described = describe(acquisition);
    if (described === null) {
      continue;
    }
    try {
      const bytes = await jpegForAcquisition(cache, layout.bbox, acquisition.tiles);
      if (bytes === null) {
        continue;
      }
      const publicPath = getPublicSatellitePath(imagePath);
      await mkdir(dirname(publicPath), { recursive: true });
      await writeFile(publicPath, bytes);
      return { ...described, imagePath };
    } catch (error) {
      console.warn(
        `Sentinel crop failed for ${layout.slug} on ${acquisition.datetime}:`,
        errorMessage(error),
      );
    }
  }
  return null;
}

async function jpegForAcquisition(cache, bbox, tiles) {
  const tileIds = tiles.map((tile) => tile.id).sort();
  const key = [bbox.west, bbox.south, bbox.east, bbox.north, ...tileIds].join("|");
  const existing = cache.crops.get(key);
  if (existing !== undefined) {
    return await existing;
  }
  const pending = renderCropJpeg(bbox, tiles);
  cache.crops.set(key, pending);
  try {
    return await pending;
  } catch (error) {
    cache.crops.delete(key);
    throw error;
  }
}

async function renderCropJpeg(bbox, tiles) {
  const ordered = [...tiles].sort((left, right) => left.id.localeCompare(right.id));
  const colorBands = ordered.map((tile) => ({
    href: tile.href,
    epsg: tile.epsg,
    samples: [0, 1, 2],
  }));
  const classBands = ordered.map((tile) => ({ href: tile.sclHref, epsg: tile.epsg, samples: [0] }));
  const [colorPlacements, classPlacements] = await Promise.all([
    Promise.all(colorBands.map((band) => readBand(bbox, band))),
    Promise.all(classBands.map((band) => readBand(bbox, band))),
  ]);
  const rgb = new Uint8Array(SATELLITE_IMAGE_WIDTH * SATELLITE_IMAGE_HEIGHT * 3);
  const scl = new Uint8Array(SATELLITE_IMAGE_WIDTH * SATELLITE_IMAGE_HEIGHT);
  for (const placement of colorPlacements) {
    if (placement !== null) {
      stampRaster(rgb, bbox, placement);
    }
  }
  for (const placement of classPlacements) {
    if (placement !== null) {
      stampClass(scl, bbox, placement);
    }
  }
  const pixels = assessRgbPixels(rgb);
  const cloud = assessSclPixels(scl);
  const reason = pixels.reason === "nodata" ? "nodata" : (cloud.reason ?? pixels.reason);
  if (reason !== null) {
    console.warn(`Rejected Sentinel crop (${reason} ${cloud.cloudFraction.toFixed(2)})`);
    return null;
  }
  return encodeJpeg(rgb);
}

async function readBand(bbox, band) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), COG_TIMEOUT_MS);
  try {
    return await loadBand(bbox, band, controller.signal);
  } finally {
    clearTimeout(timeout);
  }
}

async function loadBand(bbox, band, signal) {
  const tiff = await fromUrl(band.href, {}, signal);
  const full = await tiff.getImage(0);
  const overview = await coarsestOverview(tiff, full);
  const forward = utmForward(band.epsg);
  const window = overviewWindow({ full, overview }, forward, bbox);
  if (window === null) {
    return null;
  }
  const raster = await overview.readRasters({
    window: [window.left, window.top, window.right, window.bottom],
    samples: band.samples,
    interleave: true,
    fillValue: 0,
    signal,
  });
  const origin = full.getOrigin();
  const resolution = overview.getResolution(full);
  return {
    forward,
    originX: origin[0],
    originY: origin[1],
    resX: resolution[0],
    resY: resolution[1],
    windowLeft: window.left,
    windowTop: window.top,
    raster,
    rasterWidth: window.right - window.left,
    rasterHeight: window.bottom - window.top,
  };
}

async function coarsestOverview(tiff, full) {
  const count = await tiff.getImageCount();
  let chosen = full;
  let chosenMeters = Math.abs(full.getResolution()[0]);
  for (let index = 1; index < count; index += 1) {
    const image = await tiff.getImage(index);
    const meters = Math.abs(image.getResolution(full)[0]);
    if (meters <= OVERVIEW_METERS && meters > chosenMeters) {
      chosen = image;
      chosenMeters = meters;
    }
  }
  return chosen;
}

function utmForward(epsg) {
  const code = Number(epsg);
  const south = code >= 32700 && code <= 32760;
  const north = code >= 32600 && code <= 32660;
  if (!south && !north) {
    throw new Error(`Unsupported Sentinel CRS EPSG:${code}`);
  }
  const zone = code % 100;
  const hemisphere = south ? " +south" : "";
  const name = `EPSG:${code}`;
  proj4.defs(name, `+proj=utm +zone=${zone}${hemisphere} +datum=WGS84 +units=m +no_defs`);
  return proj4("EPSG:4326", name).forward;
}

function overviewWindow(images, forward, bbox) {
  const { full, overview } = images;
  const origin = full.getOrigin();
  const resolution = overview.getResolution(full);
  const projected = projectedExtents(forward, bbox);
  const pad = 2;
  const x0 = (projected.minX - origin[0]) / resolution[0];
  const x1 = (projected.maxX - origin[0]) / resolution[0];
  const y0 = (projected.maxY - origin[1]) / resolution[1];
  const y1 = (projected.minY - origin[1]) / resolution[1];
  const left = Math.floor(Math.min(x0, x1)) - pad;
  const right = Math.ceil(Math.max(x0, x1)) + pad;
  const top = Math.floor(Math.min(y0, y1)) - pad;
  const bottom = Math.ceil(Math.max(y0, y1)) + pad;
  const width = overview.getWidth();
  const height = overview.getHeight();
  const clampedLeft = clamp(left, 0, width);
  const clampedTop = clamp(top, 0, height);
  const clampedRight = clamp(right, 0, width);
  const clampedBottom = clamp(bottom, 0, height);
  if (clampedRight - clampedLeft < 1 || clampedBottom - clampedTop < 1) {
    return null;
  }
  return {
    left: clampedLeft,
    top: clampedTop,
    right: clampedRight,
    bottom: clampedBottom,
  };
}

function projectedExtents(forward, bbox) {
  const west = Number(bbox.west);
  const east = Number(bbox.east);
  const south = Number(bbox.south);
  const north = Number(bbox.north);
  const midLon = (west + east) / 2;
  const midLat = (south + north) / 2;
  const samples = [
    [west, south],
    [west, north],
    [east, south],
    [east, north],
    [midLon, south],
    [midLon, north],
    [west, midLat],
    [east, midLat],
  ];
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const sample of samples) {
    const [mapX, mapY] = forward(sample);
    minX = Math.min(minX, mapX);
    maxX = Math.max(maxX, mapX);
    minY = Math.min(minY, mapY);
    maxY = Math.max(maxY, mapY);
  }
  return { minX, maxX, minY, maxY };
}

function stampClass(classes, bbox, placement) {
  const west = Number(bbox.west);
  const east = Number(bbox.east);
  const south = Number(bbox.south);
  const north = Number(bbox.north);
  for (let y = 0; y < SATELLITE_IMAGE_HEIGHT; y += 1) {
    const lat = north - ((y + 0.5) / SATELLITE_IMAGE_HEIGHT) * (north - south);
    for (let x = 0; x < SATELLITE_IMAGE_WIDTH; x += 1) {
      const index = y * SATELLITE_IMAGE_WIDTH + x;
      if (classes[index] !== 0) {
        continue;
      }
      const lon = west + ((x + 0.5) / SATELLITE_IMAGE_WIDTH) * (east - west);
      const value = classAt(placement, lon, lat);
      if (value > 0) {
        classes[index] = value;
      }
    }
  }
}

function classAt(placement, lon, lat) {
  const [mapX, mapY] = placement.forward([lon, lat]);
  const pixelX = Math.round((mapX - placement.originX) / placement.resX - placement.windowLeft);
  const pixelY = Math.round((mapY - placement.originY) / placement.resY - placement.windowTop);
  if (
    pixelX < 0 ||
    pixelY < 0 ||
    pixelX >= placement.rasterWidth ||
    pixelY >= placement.rasterHeight
  ) {
    return 0;
  }
  return placement.raster[pixelY * placement.rasterWidth + pixelX];
}

function stampRaster(rgb, bbox, placement) {
  const west = Number(bbox.west);
  const east = Number(bbox.east);
  const south = Number(bbox.south);
  const north = Number(bbox.north);
  for (let y = 0; y < SATELLITE_IMAGE_HEIGHT; y += 1) {
    const lat = north - ((y + 0.5) / SATELLITE_IMAGE_HEIGHT) * (north - south);
    for (let x = 0; x < SATELLITE_IMAGE_WIDTH; x += 1) {
      const target = (y * SATELLITE_IMAGE_WIDTH + x) * 3;
      if (rgb[target] !== 0 || rgb[target + 1] !== 0 || rgb[target + 2] !== 0) {
        continue;
      }
      const lon = west + ((x + 0.5) / SATELLITE_IMAGE_WIDTH) * (east - west);
      copyPixel(rgb, target, { placement, lon, lat });
    }
  }
}

function copyPixel(rgb, target, sample) {
  const { placement, lon, lat } = sample;
  const [mapX, mapY] = placement.forward([lon, lat]);
  const pixelX = Math.round((mapX - placement.originX) / placement.resX - placement.windowLeft);
  const pixelY = Math.round((mapY - placement.originY) / placement.resY - placement.windowTop);
  if (
    pixelX < 0 ||
    pixelY < 0 ||
    pixelX >= placement.rasterWidth ||
    pixelY >= placement.rasterHeight
  ) {
    return;
  }
  const source = (pixelY * placement.rasterWidth + pixelX) * 3;
  const red = placement.raster[source];
  const green = placement.raster[source + 1];
  const blue = placement.raster[source + 2];
  if (red === 0 && green === 0 && blue === 0) {
    return;
  }
  rgb[target] = red;
  rgb[target + 1] = green;
  rgb[target + 2] = blue;
}

function encodeJpeg(rgb) {
  const width = SATELLITE_IMAGE_WIDTH;
  const height = SATELLITE_IMAGE_HEIGHT;
  const rgba = new Uint8Array(width * height * 4);
  for (let index = 0, target = 0; index < rgb.length; index += 3, target += 4) {
    rgba[target] = rgb[index];
    rgba[target + 1] = rgb[index + 1];
    rgba[target + 2] = rgb[index + 2];
    rgba[target + 3] = 255;
  }
  let quality = JPEG_QUALITY;
  let encoded = jpeg.encode({ data: rgba, width, height }, quality);
  while (encoded.data.length > JPEG_BYTE_LIMIT && quality > JPEG_QUALITY_FLOOR) {
    quality -= 10;
    encoded = jpeg.encode({ data: rgba, width, height }, quality);
  }
  return Buffer.from(encoded.data);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function pixelAt(pixels, width, x, y) {
  const index = (y * width + x) * 3;
  return [pixels[index], pixels[index + 1], pixels[index + 2]];
}

function getPngChannelCount(colorType) {
  if (colorType === 2) {
    return 3;
  }
  if (colorType === 6) {
    return 4;
  }
  throw new Error(`Unsupported PNG color type: ${colorType}`);
}

function unfilterPngRow(currentRow, previousRow, channels, filterType) {
  const bytesPerPixel = channels;
  switch (filterType) {
    case 0:
      return;
    case 1:
      for (let index = 0; index < currentRow.length; index += 1) {
        const left = index >= bytesPerPixel ? currentRow[index - bytesPerPixel] : 0;
        currentRow[index] = (currentRow[index] + left) & 0xff;
      }
      return;
    case 2:
      for (let index = 0; index < currentRow.length; index += 1) {
        currentRow[index] = (currentRow[index] + previousRow[index]) & 0xff;
      }
      return;
    case 3:
      for (let index = 0; index < currentRow.length; index += 1) {
        const left = index >= bytesPerPixel ? currentRow[index - bytesPerPixel] : 0;
        const up = previousRow[index];
        currentRow[index] = (currentRow[index] + Math.floor((left + up) / 2)) & 0xff;
      }
      return;
    case 4:
      for (let index = 0; index < currentRow.length; index += 1) {
        const left = index >= bytesPerPixel ? currentRow[index - bytesPerPixel] : 0;
        const up = previousRow[index];
        const upLeft = index >= bytesPerPixel ? previousRow[index - bytesPerPixel] : 0;
        currentRow[index] = (currentRow[index] + paethPredictor(left, up, upLeft)) & 0xff;
      }
      return;
    default:
      throw new Error(`Unsupported PNG filter type: ${filterType}`);
  }
}

function paethPredictor(left, up, upLeft) {
  const prediction = left + up - upLeft;
  const leftDistance = Math.abs(prediction - left);
  const upDistance = Math.abs(prediction - up);
  const upLeftDistance = Math.abs(prediction - upLeft);
  if (leftDistance <= upDistance && leftDistance <= upLeftDistance) {
    return left;
  }
  if (upDistance <= upLeftDistance) {
    return up;
  }
  return upLeft;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await main();
}
