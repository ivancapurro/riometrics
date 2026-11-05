import { deflateSync } from "node:zlib";
import { describe, expect, test } from "vitest";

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

function createSolidPngBuffer([red, green, blue, alpha]) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.from([0, red, green, blue, alpha]);
  return Buffer.concat([
    PNG_SIGNATURE,
    chunkPng("IHDR", ihdr),
    chunkPng("IDAT", deflateSync(raw)),
    chunkPng("IEND", Buffer.alloc(0)),
  ]);
}

const WHITE_PNG = createSolidPngBuffer([255, 255, 255, 255]);
const CLEAR_PNG = createSolidPngBuffer([24, 96, 48, 255]);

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

    expect(whiteFraction).toBeGreaterThan(SATELLITE_WHITE_PIXEL_THRESHOLD);
    expect(clearFraction).toBeLessThan(SATELLITE_WHITE_PIXEL_THRESHOLD);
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
