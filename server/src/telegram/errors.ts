export class TelegramSendError extends Error {
  readonly status: number | undefined;

  constructor(status: number | undefined) {
    super("Telegram send failed");
    this.name = "TelegramSendError";
    this.status = status;
  }
}

export class AlertStateError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AlertStateError";
  }
}

export class AlertConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AlertConfigError";
  }
}

export class StateConflictError extends Error {
  constructor(options?: { cause?: unknown }) {
    super("Alert state was updated by another run", options);
    this.name = "StateConflictError";
  }
}
