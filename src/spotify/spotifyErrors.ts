export type SpotifyErrorCode =
  | "NO_CONTENT"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "SERVER_ERROR"
  | "NETWORK_ERROR"
  | "INCOMPLETE_DATA"
  | "UNKNOWN";

export class SpotifyClientError extends Error {
  readonly code: SpotifyErrorCode;
  readonly status: number | null;
  readonly retryable: boolean;

  constructor(
    message: string,
    code: SpotifyErrorCode,
    options?: { status?: number | null; retryable?: boolean; cause?: unknown },
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "SpotifyClientError";
    this.code = code;
    this.status = options?.status ?? null;
    this.retryable = options?.retryable ?? false;
  }
}

export function isSpotifyClientError(error: unknown): error is SpotifyClientError {
  return error instanceof SpotifyClientError;
}
