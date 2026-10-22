export { createInaClient } from "./ina/client.ts";
export { InaParseError, InaRequestError } from "./ina/errors.ts";
export { latestObservation, parseSeries18Observations } from "./ina/parse-series18.ts";
export type {
  FetchLike,
  InaClientOptions,
  InaDateRange,
  InaSeries18Client,
  InaSeries18Point,
  Series18ParseResult,
  Series18SkipReason,
  SkippedSeries18Item,
} from "./ina/types.ts";
