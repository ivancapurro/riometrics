export type RequestEnding<Value> =
  | { kind: "answered"; value: Value }
  | { kind: "failed" }
  /** Every caller gave up, which says nothing about the source. */
  | { kind: "abandoned" };

export type SharedRequestDeps<Value> = {
  run: (signal: AbortSignal) => Promise<Value>;
  /** Called once, before any caller learns how the request ended. */
  onEnd: (ending: RequestEnding<Value>) => void;
};

/** Waits for the request's answer, or until this caller's own signal aborts. */
export type JoinRequest<Value> = (signal: AbortSignal | undefined) => Promise<Value>;

const TIME_LIMIT_ERROR = "TimeoutError";

/**
 * One request for many callers. Each one can give up without cutting the others, and the request
 * stops when nobody waits for it. A caller that runs out of time does end it for everyone: the
 * source had that caller's whole limit to answer, so it failed.
 */
export function shareRequest<Value>(deps: SharedRequestDeps<Value>): JoinRequest<Value> {
  const controller = new AbortController();
  let waiting = 0;
  let ended = false;

  const end = (ending: RequestEnding<Value>) => {
    if (!ended) {
      ended = true;
      deps.onEnd(ending);
    }
  };
  const outcome = settle(deps.run(controller.signal), end);

  const leave = (signal: AbortSignal | undefined) => {
    waiting -= 1;
    if (signal?.aborted !== true) {
      return;
    }
    if (ranOutOfTime(signal)) {
      end({ kind: "failed" });
      controller.abort(signal.reason);
    } else if (waiting === 0) {
      end({ kind: "abandoned" });
      controller.abort(signal.reason);
    }
  };

  return async (signal) => {
    waiting += 1;
    try {
      return await unlessAborted(outcome, signal);
    } finally {
      leave(signal);
    }
  };
}

async function settle<Value>(
  work: Promise<Value>,
  end: (ending: RequestEnding<Value>) => void,
): Promise<Value> {
  try {
    const value = await work;
    end({ kind: "answered", value });
    return value;
  } catch (error) {
    end({ kind: "failed" });
    throw error;
  }
}

function ranOutOfTime(signal: AbortSignal): boolean {
  return signal.reason instanceof Error && signal.reason.name === TIME_LIMIT_ERROR;
}

async function unlessAborted<Value>(
  work: Promise<Value>,
  signal: AbortSignal | undefined,
): Promise<Value> {
  if (signal === undefined) {
    return await work;
  }
  let onAbort: () => void = () => undefined;
  const aborted = new Promise<never>((_resolve, reject) => {
    onAbort = () => reject(signal.reason);
  });
  signal.addEventListener("abort", onAbort, { once: true });
  try {
    return await Promise.race([work, aborted]);
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}
