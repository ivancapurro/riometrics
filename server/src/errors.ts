export class PrefecturaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PrefecturaError";
  }
}

export class PrefecturaHttpError extends PrefecturaError {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "PrefecturaHttpError";
    this.status = status;
  }
}

export class PrefecturaTimeoutError extends PrefecturaError {
  constructor(message: string) {
    super(message);
    this.name = "PrefecturaTimeoutError";
  }
}

export class PrefecturaNetworkError extends PrefecturaError {
  constructor(message: string) {
    super(message);
    this.name = "PrefecturaNetworkError";
  }
}

export class PrefecturaBodyTooLargeError extends PrefecturaError {
  constructor(message: string) {
    super(message);
    this.name = "PrefecturaBodyTooLargeError";
  }
}

export class PrefecturaParseError extends PrefecturaError {
  constructor(message: string) {
    super(message);
    this.name = "PrefecturaParseError";
  }
}

export class PrefecturaDbConfigError extends PrefecturaError {
  constructor(message: string) {
    super(message);
    this.name = "PrefecturaDbConfigError";
  }
}

export class PrefecturaDbError extends PrefecturaError {
  constructor(message: string) {
    super(message);
    this.name = "PrefecturaDbError";
  }
}
