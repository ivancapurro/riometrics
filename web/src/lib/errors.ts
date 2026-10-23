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

export class FutureMorningReadingError extends Error {
  constructor() {
    super("The morning reading is still in the future");
    this.name = "FutureMorningReadingError";
  }
}
