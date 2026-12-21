import { neon } from "@neondatabase/serverless";
import { ART_TIMEZONE_OFFSET } from "../constants.js";
import { PrefecturaDbError } from "../errors.js";
import type {
  HistoryQuery,
  NeonSqlExecutor,
  PrefecturaHistoryStore,
  PrefecturaIngestRow,
  PrefecturaIngestStore,
  SqlStatement,
  StoredPrefecturaReading,
} from "./types.js";

const ART_OFFSET_MS = 3 * 60 * 60 * 1000;

const INSERT_SQL = `
  INSERT INTO prefectura_readings (
    station_slug,
    prefectura_id,
    observed_at,
    height_m,
    variation_m,
    trend,
    alert_level_m,
    evacuation_level_m
  )
  SELECT * FROM UNNEST(
    $1::text[],
    $2::text[],
    $3::timestamptz[],
    $4::numeric[],
    $5::numeric[],
    $6::text[],
    $7::numeric[],
    $8::numeric[]
  )
  ON CONFLICT (station_slug, observed_at) DO UPDATE SET
    variation_m        = COALESCE(prefectura_readings.variation_m, EXCLUDED.variation_m),
    trend              = COALESCE(prefectura_readings.trend, EXCLUDED.trend),
    alert_level_m      = COALESCE(prefectura_readings.alert_level_m, EXCLUDED.alert_level_m),
    evacuation_level_m = COALESCE(prefectura_readings.evacuation_level_m, EXCLUDED.evacuation_level_m)
  WHERE (prefectura_readings.variation_m IS NULL AND EXCLUDED.variation_m IS NOT NULL)
     OR (prefectura_readings.trend IS NULL AND EXCLUDED.trend IS NOT NULL)
     OR (prefectura_readings.alert_level_m IS NULL AND EXCLUDED.alert_level_m IS NOT NULL)
     OR (prefectura_readings.evacuation_level_m IS NULL AND EXCLUDED.evacuation_level_m IS NOT NULL)
  RETURNING (xmax = 0) AS inserted
`;

const PRUNE_SQL = `
  DELETE FROM prefectura_readings
  WHERE observed_at < now() - interval '12 months'
`;

const HISTORY_SELECT_SQL = `
  SELECT observed_at, height_m, alert_level_m, evacuation_level_m
  FROM prefectura_readings
  WHERE station_slug = $1 AND observed_at >= $2
  ORDER BY observed_at ASC
`;

function padTwo(value: number): string {
  return String(value).padStart(2, "0");
}

function formatArtIso(raw: unknown): string {
  const date = raw instanceof Date ? raw : new Date(String(raw));
  if (Number.isNaN(date.getTime())) {
    throw new PrefecturaDbError("Invalid observed_at timestamp from database");
  }
  const shifted = new Date(date.getTime() - ART_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = padTwo(shifted.getUTCMonth() + 1);
  const day = padTwo(shifted.getUTCDate());
  const hour = padTwo(shifted.getUTCHours());
  const minute = padTwo(shifted.getUTCMinutes());
  const second = padTwo(shifted.getUTCSeconds());
  return `${year}-${month}-${day}T${hour}:${minute}:${second}${ART_TIMEZONE_OFFSET}`;
}

function parseRequiredNumber(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) {
    throw new PrefecturaDbError("Invalid numeric reading from database");
  }
  return num;
}

function parseOptionalNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  return parseRequiredNumber(raw);
}

function buildInsertParams(rows: readonly PrefecturaIngestRow[]): readonly unknown[] {
  return [
    rows.map((row) => row.stationSlug),
    rows.map((row) => row.prefecturaId),
    rows.map((row) => row.observedAtIso),
    rows.map((row) => row.heightM),
    rows.map((row) => row.variationM),
    rows.map((row) => row.trend),
    rows.map((row) => row.alertLevelM),
    rows.map((row) => row.evacuationLevelM),
  ];
}

function extractInsertedCount(results: readonly unknown[]): number {
  const first = results[0];
  if (first && typeof first === "object" && "rowCount" in first) {
    const count = Number((first as { rowCount: unknown }).rowCount);
    return Number.isFinite(count) ? count : 0;
  }
  if (Array.isArray(first)) {
    // A row filled in by ON CONFLICT DO UPDATE comes back with inserted = false.
    return first.filter((row) => (row as { inserted?: unknown })?.inserted !== false).length;
  }
  return 0;
}

export function createNeonSqlExecutor(
  connectionString: string,
  signal?: AbortSignal,
): NeonSqlExecutor {
  const sql = neon(connectionString);
  const fetchOptions = signal ? { fetchOptions: { signal } } : undefined;

  return {
    async query(text, params = []) {
      const rows = await sql.query(text, [...params], fetchOptions);
      return rows as readonly Record<string, unknown>[];
    },
    async transaction(statements: readonly SqlStatement[]) {
      return await sql.transaction(
        statements.map((stmt) => sql.query(stmt.text, [...stmt.params])),
        fetchOptions,
      );
    },
  };
}

export function createNeonIngestStore(sql: NeonSqlExecutor): PrefecturaIngestStore {
  return {
    async saveAndPrune(rows: readonly PrefecturaIngestRow[]): Promise<{ insertedCount: number }> {
      try {
        const results = await sql.transaction([
          { text: INSERT_SQL, params: buildInsertParams(rows) },
          { text: PRUNE_SQL, params: [] },
        ]);
        return { insertedCount: extractInsertedCount(results) };
      } catch (error) {
        if (error instanceof PrefecturaDbError) {
          throw error;
        }
        throw new PrefecturaDbError("Neon ingest transaction failed");
      }
    },
  };
}

export function createNeonHistoryStore(sql: NeonSqlExecutor): PrefecturaHistoryStore {
  return {
    async readStationHistory(query: HistoryQuery): Promise<readonly StoredPrefecturaReading[]> {
      try {
        const rows = await sql.query(HISTORY_SELECT_SQL, [query.stationSlug, query.sinceIso]);
        return rows.map((row) => ({
          observed_at_art: formatArtIso(row.observed_at),
          height_m: parseRequiredNumber(row.height_m),
          alert_level_m: parseOptionalNumber(row.alert_level_m),
          evacuation_level_m: parseOptionalNumber(row.evacuation_level_m),
        }));
      } catch (error) {
        if (error instanceof PrefecturaDbError) {
          throw error;
        }
        throw new PrefecturaDbError("Neon history query failed");
      }
    },
  };
}
