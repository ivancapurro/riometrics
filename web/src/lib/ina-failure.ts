import {
  InaBodyTooLargeError,
  InaHttpError,
  InaNetworkError,
  InaPayloadError,
  InaTimeoutError,
} from "./errors";

export function isInaReadFailure(error: unknown): boolean {
  return isTransportFailure(error) || error instanceof InaPayloadError;
}

function isTransportFailure(error: unknown): boolean {
  return (
    error instanceof InaNetworkError ||
    error instanceof InaTimeoutError ||
    error instanceof InaHttpError ||
    error instanceof InaBodyTooLargeError
  );
}
