const FLUSH_MS = 20;

export type DeferredResponse = {
  promise: Promise<Response>;
  resolve: (response: Response) => void;
};

export function deferredResponse(): DeferredResponse {
  let settle: (response: Response) => void = () => undefined;
  const promise = new Promise<Response>((resolve) => {
    settle = resolve;
  });
  return { promise, resolve: (response) => settle(response) };
}

export function flushPendingWork(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, FLUSH_MS);
  });
}

export function hang(signal: AbortSignal | null | undefined): Promise<Response> {
  return new Promise((_resolve, reject) => {
    if (signal === undefined || signal === null) {
      reject(new Error("missing AbortSignal"));
      return;
    }
    signal.addEventListener(
      "abort",
      () => {
        reject(signal.reason);
      },
      { once: true },
    );
  });
}
