export class InaRequestError extends Error {
  readonly status: number | undefined;

  constructor(message: string, options?: { status?: number; cause?: unknown }) {
    super(message, options?.cause === undefined ? undefined : { cause: options.cause });
    this.name = "InaRequestError";
    this.status = options?.status;
  }
}

export class InaParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InaParseError";
  }
}
