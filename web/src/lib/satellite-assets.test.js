import { readdirSync } from "node:fs";
import { mkdir, mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { afterEach, describe, expect, test, vi } from "vitest";

import {
  assessRgbPixels,
  assessSclPixels,
  buildNormalCandidates,
  CROP_NODATA_LIMIT,
  chooseCoveringAcquisition,
  chooseNormalCandidate,
  cloudFractionFromImageBytes,
  cloudFractionFromPixels,
  medianByMonth,
  monthMedian,
  rankNormalAcquisitions,
  SATELLITE_WHITE_PIXEL_THRESHOLD,
  SCENE_CLOUD_COVER_LIMIT,
  SCL_CLOUD_LIMIT,
  satelliteSummaryText,
} from "../../scripts/satellite-assets.mjs";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CRC_TABLE = buildCrcTable();
function buildCrcTable() {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let crc = index;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) !== 0 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
    table[index] = crc >>> 0;
  }
  return table;
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunkPng(type, data) {
  const chunkType = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([chunkType, data])));
  return Buffer.concat([length, chunkType, data, crc]);
}

function createPngBuffer(width, height, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const row = [];
  for (let index = 0; index < pixels.length; index += 1) {
    if (index % width === 0) {
      row.push(0);
    }
    const [red, green, blue, alpha] = pixels[index];
    row.push(red, green, blue, alpha);
  }
  return Buffer.concat([
    PNG_SIGNATURE,
    chunkPng("IHDR", ihdr),
    chunkPng("IDAT", deflateSync(Buffer.from(row))),
    chunkPng("IEND", Buffer.alloc(0)),
  ]);
}

const WHITE_PNG = createPngBuffer(1, 1, [[255, 255, 255, 255]]);
const CLEAR_PNG = createPngBuffer(1, 1, [[24, 96, 48, 255]]);
const CLOUDY_PNG = createPngBuffer(4, 4, [
  [248, 248, 248, 255],
  [244, 244, 244, 255],
  [238, 238, 238, 255],
  [235, 235, 235, 255],
  [242, 242, 242, 255],
  [246, 246, 246, 255],
  [241, 241, 241, 255],
  [239, 239, 239, 255],
  [250, 250, 250, 255],
  [249, 249, 249, 255],
  [15, 120, 68, 255],
  [243, 243, 243, 255],
  [247, 247, 247, 255],
  [240, 240, 240, 255],
  [236, 236, 236, 255],
  [233, 233, 233, 255],
]);
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function importSatelliteAssetsFresh() {
  vi.resetModules();
  return await import("../../scripts/satellite-assets.mjs");
}

describe("the median helpers", () => {
  test("the month median keeps the middle value or averages the two in the center", () => {
    expect(monthMedian([3.4, 3.7, 3.9])).toBe(3.7);
    expect(monthMedian([3.4, 3.7, 3.9, 4.1])).toBe(3.8);
  });

  test("the median by month groups dates by calendar month", () => {
    const medians = medianByMonth([
      { date: "2024-01-01", heightCm: 320 },
      { date: "2025-01-01", heightCm: 360 },
      { date: "2024-02-01", heightCm: 400 },
      { date: "2025-02-01", heightCm: 500 },
    ]);

    expect(medians.get(1)).toBe(340);
    expect(medians.get(2)).toBe(450);
  });
});

describe("the normal selection helpers", () => {
  test("same-month candidates win when they fit the median", () => {
    const candidates = buildNormalCandidates({
      heightsByDate: new Map([["2025-11-28", 378]]),
      month: 11,
      medianCm: 374,
    });

    expect(candidates.sameMonth.map((candidate) => candidate.date)).toEqual(["2025-11-28"]);
    expect(chooseNormalCandidate(candidates)?.date).toBe("2025-11-28");
  });
});

const PASO_CROP = { west: -59.1, south: -27.65, east: -58.3, north: -27.1 };

function squareGeometry(west, south, east, north) {
  return {
    type: "Polygon",
    coordinates: [
      [
        [west, south],
        [east, south],
        [east, north],
        [west, north],
        [west, south],
      ],
    ],
  };
}

function sceneTile(input) {
  return {
    id: input.id,
    datetime: input.datetime,
    cloudCover: input.cloudCover,
    datatakeId: input.datatakeId,
    epsg: 32721,
    geometry: input.geometry,
    visualHref: `https://example.test/${input.id}.tif`,
  };
}

describe("the scene selection", () => {
  test("the latest acquisition whose tiles together cover the crop is chosen", () => {
    const newerPartial = sceneTile({
      id: "newer-partial",
      datetime: "2026-12-13T14:00:17.000Z",
      cloudCover: 5,
      datatakeId: "newer",
      geometry: squareGeometry(-58.7, -28.1, -57.9, -27.05),
    });
    const west = sceneTile({
      id: "covering-west",
      datetime: "2026-11-26T14:10:16.000Z",
      cloudCover: 9,
      datatakeId: "covering",
      geometry: squareGeometry(-60.05, -28.1, -58.7, -27.05),
    });
    const east = sceneTile({
      id: "covering-east",
      datetime: "2026-11-26T14:10:12.000Z",
      cloudCover: 15,
      datatakeId: "covering",
      geometry: squareGeometry(-58.7, -28.1, -57.9, -27.05),
    });
    const outside = sceneTile({
      id: "covering-outside",
      datetime: "2026-11-26T14:10:01.000Z",
      cloudCover: 4,
      datatakeId: "covering",
      geometry: squareGeometry(-57.2, -26.2, -56.4, -25.4),
    });

    const chosen = chooseCoveringAcquisition([east, newerPartial, outside, west], PASO_CROP);

    expect(chosen?.datatakeId).toBe("covering");
    expect(chosen?.tiles.map((tile) => tile.id)).toEqual(["covering-east", "covering-west"]);
  });

  test("a covering acquisition is skipped when a tile over the crop is too cloudy", () => {
    const cloudyWest = sceneTile({
      id: "cloudy-west",
      datetime: "2026-11-28T14:10:21.000Z",
      cloudCover: SCENE_CLOUD_COVER_LIMIT + 1,
      datatakeId: "cloudy",
      geometry: squareGeometry(-60.05, -28.1, -58.7, -27.05),
    });
    const cloudyEast = sceneTile({
      id: "cloudy-east",
      datetime: "2026-11-28T14:10:18.000Z",
      cloudCover: 10,
      datatakeId: "cloudy",
      geometry: squareGeometry(-58.7, -28.1, -57.9, -27.05),
    });
    const clearWest = sceneTile({
      id: "clear-west",
      datetime: "2026-11-26T14:10:16.000Z",
      cloudCover: 9,
      datatakeId: "clear",
      geometry: squareGeometry(-60.05, -28.1, -58.7, -27.05),
    });
    const clearEast = sceneTile({
      id: "clear-east",
      datetime: "2026-11-26T14:10:12.000Z",
      cloudCover: 12,
      datatakeId: "clear",
      geometry: squareGeometry(-58.7, -28.1, -57.9, -27.05),
    });

    const chosen = chooseCoveringAcquisition(
      [cloudyEast, cloudyWest, clearEast, clearWest],
      PASO_CROP,
    );

    expect(chosen?.datatakeId).toBe("clear");
  });

  test("no acquisition is chosen when none covers the crop", () => {
    const partial = sceneTile({
      id: "only-partial",
      datetime: "2026-11-26T14:10:16.000Z",
      cloudCover: 1,
      datatakeId: "partial",
      geometry: squareGeometry(-58.7, -28.1, -57.9, -27.05),
    });

    expect(chooseCoveringAcquisition([partial], PASO_CROP)).toBeNull();
  });
});

describe("the crop rejection", () => {
  test("an empty crop is rejected and a clear crop is kept", () => {
    const empty = new Uint8Array(12);
    const clear = new Uint8Array([20, 80, 40, 30, 90, 50, 25, 70, 35, 40, 100, 60]);

    expect(assessRgbPixels(empty).reason).toBe("nodata");
    expect(assessRgbPixels(clear).reason).toBeNull();
  });

  test("a mostly white crop is rejected as cloud", () => {
    const pixels = new Uint8Array(12);
    pixels.set([255, 255, 255, 255, 255, 255, 255, 255, 255, 20, 80, 40]);

    expect(assessRgbPixels(pixels).reason).toBe("cloud");
    expect(assessRgbPixels(pixels).cloudFraction).toBeGreaterThan(SATELLITE_WHITE_PIXEL_THRESHOLD);
  });

  test("a few empty pixels do not reject a crop that is otherwise clear", () => {
    const pixelCount = 40;
    const pixels = new Uint8Array(pixelCount * 3);
    for (let index = 0; index < pixelCount; index += 1) {
      pixels[index * 3] = 24;
      pixels[index * 3 + 1] = 96;
      pixels[index * 3 + 2] = 48;
    }
    const emptyPixels = Math.floor(pixelCount * CROP_NODATA_LIMIT);
    for (let index = 0; index < emptyPixels; index += 1) {
      pixels[index * 3] = 0;
      pixels[index * 3 + 1] = 0;
      pixels[index * 3 + 2] = 0;
    }

    expect(assessRgbPixels(pixels).reason).toBeNull();
  });

  test("cloud on the crop is rejected from the SCL classes", () => {
    const clear = sclCrop(4);
    const cloudy = sclCrop(6);

    expect(assessSclPixels(clear).reason).toBeNull();
    expect(assessSclPixels(cloudy).reason).toBe("cloud");
    expect(assessSclPixels(cloudy).cloudFraction).toBeGreaterThan(SCL_CLOUD_LIMIT);
  });
});

function sclCrop(cloudPixels) {
  const pixels = new Uint8Array(100);
  pixels.fill(4);
  const cloudClasses = [3, 8, 9, 10];
  for (let index = 0; index < cloudPixels; index += 1) {
    pixels[index] = cloudClasses[index % cloudClasses.length];
  }
  return pixels;
}

describe("the normal day", () => {
  test("the newest day inside the usual band wins", () => {
    const ranked = rankNormalAcquisitions({
      dates: [
        { dateIso: "2024-12-02", heightCm: 365 },
        { dateIso: "2025-12-16", heightCm: 360 },
        { dateIso: "2025-12-31", heightCm: 352 },
      ],
      medianCm: 365,
    });

    expect(ranked[0]?.dateIso).toBe("2025-12-31");
  });

  test("the closest day wins when the usual band has no scene", () => {
    const ranked = rankNormalAcquisitions({
      dates: [
        { dateIso: "2024-12-26", heightCm: 274 },
        { dateIso: "2022-12-02", heightCm: 276 },
      ],
      medianCm: 296,
    });

    expect(ranked[0]?.dateIso).toBe("2022-12-02");
  });

  test("the newer day wins when two days are equally far from the usual height", () => {
    const ranked = rankNormalAcquisitions({
      dates: [
        { dateIso: "2022-12-02", heightCm: 276 },
        { dateIso: "2024-12-02", heightCm: 316 },
      ],
      medianCm: 296,
    });

    expect(ranked[0]?.dateIso).toBe("2024-12-02");
  });
});

describe("the cloud detector", () => {
  test("a white pixel buffer is cloudy and a colored one is not", () => {
    expect(cloudFractionFromPixels(new Uint8Array([255, 255, 255, 255, 255, 255]))).toBe(1);
    expect(cloudFractionFromPixels(new Uint8Array([0, 128, 0, 0, 128, 0]))).toBe(0);
  });

  test("a white PNG fixture is cloudy and a colored one is clear", () => {
    const whiteFraction = cloudFractionFromImageBytes(WHITE_PNG);
    const clearFraction = cloudFractionFromImageBytes(CLEAR_PNG);
    const cloudyFraction = cloudFractionFromImageBytes(CLOUDY_PNG);

    expect(whiteFraction).toBeGreaterThan(SATELLITE_WHITE_PIXEL_THRESHOLD);
    expect(clearFraction).toBeLessThan(SATELLITE_WHITE_PIXEL_THRESHOLD);
    expect(cloudyFraction).toBeGreaterThan(SATELLITE_WHITE_PIXEL_THRESHOLD);
  });
});

describe("the latest image fallback", () => {
  test("the cloudy fallback completes without the publicPath scope bug", async () => {
    const tempPublicRoot = await mkdtemp(join(tmpdir(), "satellite-assets-public-"));
    vi.stubEnv("SATELLITE_PUBLIC_ROOT", tempPublicRoot);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(WHITE_PNG, { status: 200 })),
    );
    const { SATELLITE_LAYOUTS, selectLatestReference } = await importSatelliteAssetsFresh();
    const layout = SATELLITE_LAYOUTS[0];
    const result = await selectLatestReference({
      layout,
      heightsByDate: new Map([["2026-11-05", 720]]),
      todayIso: "2026-11-05",
    });

    expect(result).toBeNull();
    expect(readdirSync(tempPublicRoot)).toEqual([]);
  });

  test("a network failure keeps the build green and marks the manifest empty", async () => {
    const tempRoot = await mkdtemp(join(tmpdir(), "satellite-assets-main-"));
    const tempManifest = join(tempRoot, "satellite-data.generated.json");
    const tempPublicRoot = join(tempRoot, "public");
    await mkdir(tempPublicRoot, { recursive: true });
    vi.stubEnv("SATELLITE_MANIFEST_PATH", tempManifest);
    vi.stubEnv("SATELLITE_PUBLIC_ROOT", tempPublicRoot);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      }),
    );
    const { main } = await importSatelliteAssetsFresh();

    await expect(main()).resolves.toBeUndefined();
    const manifest = JSON.parse(await readFile(tempManifest, "utf8"));
    expect(manifest.cities.every((city) => city.latest === null && city.normals.length === 0)).toBe(
      true,
    );
  });
});

describe("the formatted labels", () => {
  test("the summary adds the cloud suffix only when needed", () => {
    expect(satelliteSummaryText("03/11/2026", "7,27 m")).toBe("03/11/2026 · 7,27 m");
    expect(satelliteSummaryText("03/11/2026", "7,27 m", true)).toBe(
      "03/11/2026 · 7,27 m · con nubes",
    );
  });
});
