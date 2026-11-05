import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";

export const SATELLITE_LAYER = "MODIS_Terra_CorrectedReflectance_TrueColor";
export const SATELLITE_IMAGE_WIDTH = 712;
export const SATELLITE_IMAGE_HEIGHT = 488;
export const SATELLITE_CLOUD_SAMPLE_WIDTH = 128;
export const SATELLITE_CLOUD_SAMPLE_HEIGHT = 88;
export const SATELLITE_TIMEOUT_MS = 15_000;
export const SATELLITE_WHITE_PIXEL_THRESHOLD = 0.25;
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

export const SATELLITE_LAYOUTS = [
  {
    slug: "paso-de-la-patria",
    name: "Paso de la Patria",
    placeLine: "Paso de la Patria y Corrientes",
    seriesId: 18,
    bbox: { west: "-59.1", south: "-27.65", east: "-58.3", north: "-27.1" },
    pins: [
      { name: "Paso de la Patria", at: { lon: -58.5725, lat: -27.3172 } },
      { name: "Corrientes", at: { lon: -58.834, lat: -27.4806 } },
    ],
    riverLabelAt: { lon: -58.639, lat: -27.207 },
  },
  {
    slug: "corrientes",
    name: "Corrientes",
    placeLine: "Paso de la Patria y Corrientes",
    seriesId: 19,
    bbox: { west: "-59.1", south: "-27.65", east: "-58.3", north: "-27.1" },
    pins: [
      { name: "Paso de la Patria", at: { lon: -58.5725, lat: -27.3172 } },
      { name: "Corrientes", at: { lon: -58.834, lat: -27.4806 } },
    ],
    riverLabelAt: { lon: -58.639, lat: -27.207 },
  },
  {
    slug: "barranqueras",
    name: "Barranqueras",
    placeLine: "Paso de la Patria y Corrientes",
    seriesId: 20,
    bbox: { west: "-59.1", south: "-27.65", east: "-58.3", north: "-27.1" },
    pins: [
      { name: "Paso de la Patria", at: { lon: -58.5725, lat: -27.3172 } },
      { name: "Corrientes", at: { lon: -58.834, lat: -27.4806 } },
    ],
    riverLabelAt: { lon: -58.639, lat: -27.207 },
  },
  {
    slug: "santa-fe",
    name: "Santa Fe",
    placeLine: "Santa Fe y Paraná",
    seriesId: 30,
    bbox: { west: "-61.0", south: "-31.95", east: "-60.2", north: "-31.4" },
    pins: [
      { name: "Santa Fe", at: { lon: -60.7, lat: -31.6333 } },
      { name: "Paraná", at: { lon: -60.518, lat: -31.733 } },
    ],
    riverLabelAt: { lon: -60.326, lat: -31.575 },
  },
  {
    slug: "parana",
    name: "Paraná",
    placeLine: "Santa Fe y Paraná",
    seriesId: 29,
    bbox: { west: "-61.0", south: "-31.95", east: "-60.2", north: "-31.4" },
    pins: [
      { name: "Santa Fe", at: { lon: -60.7, lat: -31.6333 } },
      { name: "Paraná", at: { lon: -60.518, lat: -31.733 } },
    ],
    riverLabelAt: { lon: -60.326, lat: -31.575 },
  },
  {
    slug: "rosario",
    name: "Rosario",
    placeLine: "Rosario",
    seriesId: 34,
    bbox: { west: "-60.9", south: "-33.15", east: "-60.1", north: "-32.6" },
    pins: [{ name: "Rosario", at: { lon: -60.639, lat: -32.9468 } }],
    riverLabelAt: { lon: -60.687, lat: -32.769 },
  },
];

export function getManifestPath() {
  return MANIFEST_PATH;
}

export function getPublicSatellitePath(imagePath) {
  return join(PUBLIC_ROOT, imagePath.replace(/^\//, ""));
}

export function worldviewPageUrl(bbox, dateIso) {
  const url = new URL("https://worldview.earthdata.nasa.gov/");
  url.searchParams.set("v", `${bbox.west},${bbox.south},${bbox.east},${bbox.north}`);
  url.searchParams.set("l", SATELLITE_LAYER);
  url.searchParams.set("t", `${dateIso}T15:00:00Z`);
  return url.toString();
}

export function worldviewSnapshotUrl(bbox, dateIso, format = "image/png") {
  const url = new URL("https://wvs.earthdata.nasa.gov/api/v1/snapshot");
  url.searchParams.set("REQUEST", "GetSnapshot");
  url.searchParams.set("LAYERS", SATELLITE_LAYER);
  url.searchParams.set("CRS", "EPSG:4326");
  url.searchParams.set("BBOX", `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`);
  url.searchParams.set("FORMAT", format);
  url.searchParams.set("WIDTH", String(SATELLITE_IMAGE_WIDTH));
  url.searchParams.set("HEIGHT", String(SATELLITE_IMAGE_HEIGHT));
  url.searchParams.set("TIME", dateIso);
  return url.toString();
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
  const previousMonth = [];
  const nextMonth = [];
  for (const [date, heightCm] of heightsByDate.entries()) {
    const currentMonth = monthFromDate(date);
    const year = Number(date.slice(0, 4));
    if (year < SATELLITE_NORMAL_START_YEAR || year > SATELLITE_NORMAL_END_YEAR) {
      continue;
    }
    const distance = Math.abs(heightCm / 100 - medianCm / 100);
    if (distance > 0.15) {
      continue;
    }
    if (currentMonth === month) {
      sameMonth.push({ date, heightCm });
      continue;
    }
    if (currentMonth === previousMonthNumber(month)) {
      previousMonth.push({ date, heightCm });
      continue;
    }
    if (currentMonth === nextMonthNumber(month)) {
      nextMonth.push({ date, heightCm });
    }
  }
  sameMonth.sort((left, right) => right.date.localeCompare(left.date));
  previousMonth.sort((left, right) => right.date.localeCompare(left.date));
  nextMonth.sort((left, right) => right.date.localeCompare(left.date));
  return { sameMonth, previousMonth, nextMonth };
}

export function previousMonthNumber(month) {
  return month === 1 ? 12 : month - 1;
}

export function nextMonthNumber(month) {
  return month === 12 ? 1 : month + 1;
}

export function chooseNormalCandidate(candidates) {
  const orderedGroups = [candidates.sameMonth, candidates.previousMonth, candidates.nextMonth];
  for (const group of orderedGroups) {
    if (group.length > 0) {
      return group[0];
    }
  }
  return null;
}

export function datesForLatestWindow(todayIso, lookbackDays = 10) {
  const dates = [];
  const day = new Date(`${todayIso}T00:00:00Z`);
  for (let offset = 0; offset < lookbackDays; offset += 1) {
    const current = new Date(day);
    current.setUTCDate(day.getUTCDate() - offset);
    dates.push(current.toISOString().slice(0, 10));
  }
  return dates;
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

export async function downloadFile(url, path, timeoutMs = SATELLITE_TIMEOUT_MS) {
  const response = await fetchWithTimeout(url, timeoutMs);
  if (!response.ok) {
    throw new Error(`Download failed with HTTP ${response.status}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
}

export async function fetchBytes(url, timeoutMs = SATELLITE_TIMEOUT_MS) {
  const response = await fetchWithTimeout(url, timeoutMs);
  if (!response.ok) {
    throw new Error(`Download failed with HTTP ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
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
  };
}

export async function readManifestIfExists() {
  if (!existsSync(MANIFEST_PATH)) {
    return null;
  }
  const raw = await readFile(MANIFEST_PATH, "utf8");
  return JSON.parse(raw);
}

export async function writeManifest(manifest) {
  await mkdir(dirname(MANIFEST_PATH), { recursive: true });
  await writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
}

export async function main() {
  const todayIso = new Date().toISOString().slice(0, 10);
  const existing = await readManifestIfExists();
  const manifest = existing ?? {
    referenceMonth: SATELLITE_REFERENCE_MONTH,
    cities: SATELLITE_LAYOUTS.map(manifestCityForLayout),
  };

  const observationsBySlug = new Map();
  for (const layout of SATELLITE_LAYOUTS) {
    try {
      observationsBySlug.set(layout.slug, await loadObservations(layout.seriesId, todayIso));
    } catch (error) {
      console.warn(`Keeping backup satellite data for ${layout.slug}:`, error.message);
      observationsBySlug.set(layout.slug, null);
    }
  }

  const nextCities = [];
  for (const layout of SATELLITE_LAYOUTS) {
    const city =
      manifest.cities.find((item) => item.slug === layout.slug) ?? manifestCityForLayout(layout);
    const observations = observationsBySlug.get(layout.slug);
    const observedRows = observations ?? [];
    const heightsByDate = dailyHeightsByDate(observedRows);
    let latest = city.latest ?? null;

    if ((city.normals ?? []).length === 0 && observations !== null) {
      const medians = medianByMonth(
        observedRows.filter((row) => Number(row.date.slice(0, 4)) <= SATELLITE_NORMAL_END_YEAR),
      );
      const computedNormals = [];
      for (let month = 1; month <= SATELLITE_NORMAL_MONTHS; month += 1) {
        const medianCm = medians.get(month);
        if (medianCm === undefined) {
          throw new Error(`Missing median for month ${month} and city ${layout.slug}`);
        }
        const selection = await selectNormalReference({ layout, heightsByDate, month, medianCm });
        computedNormals.push(selection);
      }
      city.normals = computedNormals;
    }

    if (observations !== null) {
      try {
        latest = await selectLatestReference({ layout, heightsByDate, todayIso });
        city.latest = latest;
      } catch (error) {
        console.warn(`Keeping backup latest image for ${layout.slug}:`, error.message);
      }
    } else if (latest !== null) {
      console.warn(
        `Keeping backup latest image for ${layout.slug} because observations are unavailable`,
      );
    } else {
      throw new Error(`No latest image could be refreshed for ${layout.slug}`);
    }

    nextCities.push(city);
  }

  manifest.referenceMonth = manifest.referenceMonth ?? SATELLITE_REFERENCE_MONTH;
  manifest.cities = nextCities;
  await writeManifest(manifest);
}

async function selectNormalReference({ layout, heightsByDate, month, medianCm }) {
  const candidates = buildNormalCandidates({ heightsByDate, month, medianCm });
  const imagePath = `/satelite/normal/${layout.slug}/${String(month).padStart(2, "0")}.jpg`;
  const publicPath = getPublicSatellitePath(imagePath);
  const orderedCandidates = [
    ...candidates.sameMonth,
    ...candidates.previousMonth,
    ...candidates.nextMonth,
  ];
  let fallbackCandidate = null;
  for (const candidate of orderedCandidates) {
    try {
      const cloudy = await isCloudySnapshot(layout, candidate.date);
      if (!cloudy) {
        await downloadFile(worldviewSnapshotUrl(layout.bbox, candidate.date), publicPath);
        return {
          month,
          medianCm,
          date: formatDate(candidate.date),
          dateIso: candidate.date,
          heightCm: candidate.heightCm,
          imagePath,
          worldviewUrl: worldviewPageUrl(layout.bbox, candidate.date),
        };
      }
      if (fallbackCandidate === null) {
        fallbackCandidate = candidate;
      }
    } catch (error) {
      console.warn(
        `Skipping normal candidate for ${layout.slug} month ${month} on ${candidate.date}:`,
        error.message,
      );
    }
  }
  if (fallbackCandidate === null) {
    throw new Error(`No normal candidate found for ${layout.slug} month ${month}`);
  }
  await downloadFile(worldviewSnapshotUrl(layout.bbox, fallbackCandidate.date), publicPath);
  console.warn(
    `Normal image for ${layout.slug} month ${month} has clouds; using the most recent available candidate`,
  );
  return {
    month,
    medianCm,
    date: formatDate(fallbackCandidate.date),
    dateIso: fallbackCandidate.date,
    heightCm: fallbackCandidate.heightCm,
    imagePath,
    worldviewUrl: worldviewPageUrl(layout.bbox, fallbackCandidate.date),
  };
}

export async function selectLatestReference({ layout, heightsByDate, todayIso }) {
  const dates = datesForLatestWindow(todayIso, 10);
  let fallbackCandidate = null;
  const imagePath = `/satelite/latest/${layout.slug}.png`;
  const publicPath = getPublicSatellitePath(imagePath);
  for (const date of dates) {
    const heightCm = heightsByDate.get(date);
    if (heightCm === undefined) {
      continue;
    }
    try {
      const cloudy = await isCloudySnapshot(layout, date);
      if (!cloudy) {
        await downloadFile(worldviewSnapshotUrl(layout.bbox, date), publicPath);
        return {
          date: formatDate(date),
          dateIso: date,
          heightCm,
          cloudy,
          imagePath,
          worldviewUrl: worldviewPageUrl(layout.bbox, date),
        };
      }
      if (fallbackCandidate === null) {
        fallbackCandidate = {
          date: formatDate(date),
          dateIso: date,
          heightCm,
          cloudy,
          imagePath,
          worldviewUrl: worldviewPageUrl(layout.bbox, date),
        };
      }
    } catch (error) {
      console.warn(`Failed to refresh latest image for ${layout.slug} on ${date}:`, error.message);
    }
  }
  if (fallbackCandidate !== null) {
    await downloadFile(worldviewSnapshotUrl(layout.bbox, fallbackCandidate.dateIso), publicPath);
    console.warn(
      `Latest image for ${layout.slug} is cloudy; using the most recent available candidate`,
    );
    return fallbackCandidate;
  }
  throw new Error(`No latest image could be refreshed for ${layout.slug}`);
}

async function isCloudySnapshot(layout, dateIso) {
  const raw = await fetchBytes(worldviewSnapshotUrl(layout.bbox, dateIso));
  return cloudFractionFromImageBytes(raw) > SATELLITE_WHITE_PIXEL_THRESHOLD;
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
