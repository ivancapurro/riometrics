export class InvalidHeightError extends Error {
  constructor(height: string) {
    super(`Invalid height: ${height}`);
    this.name = "InvalidHeightError";
  }
}

export class InvalidCalendarDateError extends Error {
  constructor(value: string) {
    super(`Invalid calendar date: ${value}`);
    this.name = "InvalidCalendarDateError";
  }
}

export class InvalidArtClockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidArtClockError";
  }
}

export class InvalidClockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidClockError";
  }
}

export class InaHttpError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`INA responded with HTTP ${status}`);
    this.name = "InaHttpError";
    this.status = status;
  }
}

export class InaTimeoutError extends Error {
  constructor(cause: unknown) {
    super("INA request timed out", { cause });
    this.name = "InaTimeoutError";
  }
}

export class InaNetworkError extends Error {
  constructor(cause: unknown) {
    super("INA request failed", { cause });
    this.name = "InaNetworkError";
  }
}

export class InaBodyTooLargeError extends Error {
  constructor() {
    super("INA response exceeds the size limit");
    this.name = "InaBodyTooLargeError";
  }
}

export class InaPayloadError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "InaPayloadError";
  }
}

export class InaUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InaUrlError";
  }
}

export class CityCatalogError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CityCatalogError";
  }
}
