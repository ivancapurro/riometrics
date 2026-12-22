import { describe, expect, test } from "vitest";
import { createNeonHistoryStore, createNeonIngestStore } from "./neon-store.js";
import type { NeonSqlExecutor, PrefecturaIngestRow, SqlStatement } from "./types.js";

function buildIngestRow(overrides: Partial<PrefecturaIngestRow> = {}): PrefecturaIngestRow {
  return {
    stationSlug: "corrientes",
    prefecturaId: "130",
    observedAtIso: "2026-11-11T12:00:00-03:00",
    heightM: 3.45,
    variationM: 0.12,
    trend: "CRECE",
    alertLevelM: 6.5,
    evacuationLevelM: 7.0,
    ...overrides,
  };
}

function buildFakeSqlExecutor(
  queryRows: readonly Record<string, unknown>[] = [],
  transactionResults: readonly unknown[] = [{ rowCount: 1 }, { rowCount: 0 }],
): NeonSqlExecutor & {
  queryCalls: Array<{ text: string; params: readonly unknown[] }>;
  transactionCalls: Array<readonly SqlStatement[]>;
} {
  const queryCalls: Array<{ text: string; params: readonly unknown[] }> = [];
  const transactionCalls: Array<readonly SqlStatement[]> = [];
  return {
    queryCalls,
    transactionCalls,
    async query(text, params = []) {
      queryCalls.push({ text, params });
      return queryRows;
    },
    async transaction(statements) {
      transactionCalls.push(statements);
      return transactionResults;
    },
  };
}

describe("neon-store", () => {
  test("saveAndPrune executes INSERT ON CONFLICT DO UPDATE (missing levels only) and 12-month DELETE in one transaction call with parameterized bindings", async () => {
    // Arrange
    const sql = buildFakeSqlExecutor();
    const store = createNeonIngestStore(sql);
    const rows = [
      buildIngestRow(),
      buildIngestRow({
        stationSlug: "paso-de-la-patria",
        prefecturaId: "120",
        observedAtIso: "2026-11-11T00:00:00-03:00",
        heightM: 3.3,
        variationM: null,
        trend: null,
        alertLevelM: null,
        evacuationLevelM: null,
      }),
    ];

    // Act
    await store.saveAndPrune(rows);

    // Assert
    expect(sql.queryCalls).toHaveLength(0);
    expect(sql.transactionCalls).toHaveLength(1);
    const statements = sql.transactionCalls[0];
    expect(statements).toHaveLength(2);

    const insertStmt = statements?.[0];
    const deleteStmt = statements?.[1];
    expect(insertStmt?.text).toMatch(/INSERT\s+INTO\s+prefectura_readings/i);
    expect(insertStmt?.text).toMatch(
      /ON\s+CONFLICT\s*\(\s*station_slug\s*,\s*observed_at\s*\)\s*DO\s+UPDATE/i,
    );
    expect(insertStmt?.text).toMatch(/RETURNING\s+\(xmax\s*=\s*0\)\s+AS\s+inserted/i);
    expect(insertStmt?.params.length).toBeGreaterThan(0);

    expect(deleteStmt?.text).toMatch(/DELETE\s+FROM\s+prefectura_readings/i);
    expect(deleteStmt?.text).toMatch(/interval\s*'12 months'/i);
  });

  test("saveAndPrune returns insertedCount from neon() RETURNING array results", async () => {
    // Arrange
    const insertedSql = buildFakeSqlExecutor([], [[{ "?column?": 1 }, { "?column?": 1 }], []]);
    const duplicateSql = buildFakeSqlExecutor([], [[], []]);
    const insertedStore = createNeonIngestStore(insertedSql);
    const duplicateStore = createNeonIngestStore(duplicateSql);
    const rows = [buildIngestRow(), buildIngestRow({ stationSlug: "paso-de-la-patria" })];

    // Act
    const insertedResult = await insertedStore.saveAndPrune(rows);
    const duplicateResult = await duplicateStore.saveAndPrune(rows);

    // Assert
    expect(insertedResult).toEqual({ insertedCount: 2 });
    expect(duplicateResult).toEqual({ insertedCount: 0 });
  });

  test("saveAndPrune fills missing levels on an existing reading without counting it as inserted", async () => {
    // Arrange
    const sql = buildFakeSqlExecutor([], [[{ inserted: true }, { inserted: false }], []]);
    const store = createNeonIngestStore(sql);
    const rows = [buildIngestRow(), buildIngestRow({ stationSlug: "paso-de-la-patria" })];

    // Act
    const result = await store.saveAndPrune(rows);

    // Assert
    expect(result).toEqual({ insertedCount: 1 });
    const insertText = sql.transactionCalls[0]?.[0]?.text ?? "";
    expect(insertText).toContain("DO UPDATE SET");
    expect(insertText).toContain(
      "COALESCE(prefectura_readings.alert_level_m, EXCLUDED.alert_level_m)",
    );
    expect(insertText).not.toMatch(/height_m\s*=/);
  });

  test("readStationHistory runs parameterized SELECT with $1/$2 placeholders and maps TIMESTAMPTZ/NUMERIC rows to StoredPrefecturaReading", async () => {
    // Arrange
    const sql = buildFakeSqlExecutor([
      {
        observed_at: new Date("2026-11-11T15:00:00.000Z"),
        height_m: "3.45",
        alert_level_m: "6.50",
        evacuation_level_m: null,
      },
      {
        observed_at: "2026-11-11T18:00:00.000Z",
        height_m: 3.5,
        alert_level_m: null,
        evacuation_level_m: "7.00",
      },
    ]);
    const store = createNeonHistoryStore(sql);
    const sinceIso = "2026-11-04T15:00:00.000Z";

    // Act
    const readings = await store.readStationHistory({
      stationSlug: "corrientes",
      sinceIso,
    });

    // Assert
    expect(sql.queryCalls).toHaveLength(1);
    const call = sql.queryCalls[0];
    expect(call?.text).toMatch(
      /WHERE\s+station_slug\s*=\s*\$1\s+AND\s+observed_at\s*>=\s*\$2\s+ORDER\s+BY\s+observed_at\s+ASC/i,
    );
    expect(call?.params).toEqual(["corrientes", sinceIso]);

    expect(readings).toEqual([
      {
        observed_at_art: "2026-11-11T12:00:00-03:00",
        height_m: 3.45,
        alert_level_m: 6.5,
        evacuation_level_m: null,
      },
      {
        observed_at_art: "2026-11-11T15:00:00-03:00",
        height_m: 3.5,
        alert_level_m: null,
        evacuation_level_m: 7,
      },
    ]);
  });
});
