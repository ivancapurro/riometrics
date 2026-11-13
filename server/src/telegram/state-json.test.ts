import { describe, expect, test } from "vitest";
import { AlertStateError } from "./errors.js";
import { parseAlertState } from "./state-json.js";

const VALID_STATE = {
  version: 1,
  latestReading: { calendarDate: "2026-10-28", centimeters: 650 },
  establishedTrend: null,
  pendingTrend: null,
  lastNotice: { kind: "state", calendarDate: "2026-10-28", centimeters: 650 },
};

describe("parseAlertState", () => {
  test("rejects corrupt JSON", () => {
    expect(() => parseAlertState("{")).toThrow(AlertStateError);
  });

  test("rejects a document with the wrong schema", () => {
    expect(() => parseAlertState(JSON.stringify({ version: 1 }))).toThrow(AlertStateError);
    expect(() => parseAlertState(JSON.stringify({ ...VALID_STATE, version: 2 }))).toThrow(
      AlertStateError,
    );
  });

  test("rejects impossible calendar dates", () => {
    const invalid = {
      ...VALID_STATE,
      latestReading: { calendarDate: "2026-02-30", centimeters: 650 },
    };
    expect(() => parseAlertState(JSON.stringify(invalid))).toThrow(AlertStateError);
  });
});
