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

export class InaPayloadError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "InaPayloadError";
  }
}
