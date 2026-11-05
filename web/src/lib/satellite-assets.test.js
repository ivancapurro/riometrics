import { cp, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { afterEach, describe, expect, test, vi } from "vitest";

import {
  buildNormalCandidates,
  chooseNormalCandidate,
  cloudFractionFromImageBytes,
  cloudFractionFromPixels,
  medianByMonth,
  monthMedian,
  SATELLITE_WHITE_PIXEL_THRESHOLD,
  satelliteSummaryText,
} from "../../scripts/satellite-assets.mjs";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CRC_TABLE = buildCrcTable();
const CURRENT_MANIFEST_PATH = fileURLToPath(
  new URL("./satellite-data.generated.json", import.meta.url),
);
const CURRENT_PUBLIC_SATELITE_PATH = fileURLToPath(
  new URL("../../public/satelite", import.meta.url),
);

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
const REAL_CLOUDY_FIXTURE = fileURLToPath(
  new URL("../test/fixtures/paso-worldview-cloudy.png", import.meta.url),
);
const REAL_CLEAR_FIXTURE = fileURLToPath(
  new URL("../test/fixtures/paso-worldview-clear.png", import.meta.url),
);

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
  test("same-month candidates win over the neighbor month when they fit the median", () => {
    const candidates = buildNormalCandidates({
      heightsByDate: new Map([
        ["2025-11-28", 378],
        ["2025-10-19", 371],
      ]),
      month: 11,
      medianCm: 374,
    });

    expect(candidates.sameMonth.map((candidate) => candidate.date)).toEqual(["2025-11-28"]);
    expect(candidates.previousMonth.map((candidate) => candidate.date)).toEqual(["2025-10-19"]);
    expect(chooseNormalCandidate(candidates)?.date).toBe("2025-11-28");
  });

  test("the neighbor month is used when the target month has no candidate", () => {
    const candidates = buildNormalCandidates({
      heightsByDate: new Map([
        ["2025-10-19", 371],
        ["2025-09-03", 390],
      ]),
      month: 11,
      medianCm: 374,
    });

    expect(candidates.sameMonth).toEqual([]);
    expect(chooseNormalCandidate(candidates)?.date).toBe("2025-10-19");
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

  test("real satellite fixtures exercise the cloud threshold", async () => {
    const cloudyFraction = cloudFractionFromImageBytes(await readFile(REAL_CLOUDY_FIXTURE));
    const clearFraction = cloudFractionFromImageBytes(await readFile(REAL_CLEAR_FIXTURE));

    expect(cloudyFraction).toBeGreaterThan(SATELLITE_WHITE_PIXEL_THRESHOLD);
    expect(clearFraction).toBeLessThan(SATELLITE_WHITE_PIXEL_THRESHOLD);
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

    expect(result.dateIso).toBe("2026-11-05");
    expect(result.cloudy).toBe(true);
    expect(await readFile(join(tempPublicRoot, "satelite/latest/paso-de-la-patria.png"))).toEqual(
      WHITE_PNG,
    );
  });

  test("NASA or INA failures keep the saved manifest and latest image", async () => {
    const tempRoot = await mkdtemp(join(tmpdir(), "satellite-assets-main-"));
    const tempManifest = join(tempRoot, "satellite-data.generated.json");
    const tempPublicRoot = join(tempRoot, "public");
    await writeFile(tempManifest, await readFile(CURRENT_MANIFEST_PATH));
    await mkdir(tempPublicRoot, { recursive: true });
    await cp(CURRENT_PUBLIC_SATELITE_PATH, join(tempPublicRoot, "satelite"), { recursive: true });
    const beforeManifest = await readFile(tempManifest, "utf8");
    const beforeImage = await readFile(
      join(tempPublicRoot, "satelite/latest/paso-de-la-patria.png"),
    );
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
    expect(await readFile(tempManifest, "utf8")).toBe(beforeManifest);
    expect(await readFile(join(tempPublicRoot, "satelite/latest/paso-de-la-patria.png"))).toEqual(
      beforeImage,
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
