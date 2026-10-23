export type FetchOutcome = {
  fetched: number;
  accepted: number;
};

/** True when INA returned rows and every one of them was rejected. */
export function allFetchedRowsRejected(outcome: FetchOutcome): boolean {
  return outcome.fetched > 0 && outcome.accepted === 0;
}

export function allRejectedMessage(fetched: number): string {
  return `INA returned ${fetched} rows and all were rejected`;
}
