export type SpotifyApiErrorCode =
  | "unauthorized"
  | "forbidden"
  | "rate_limited"
  | "server_error"
  | "network_error"
  | "invalid_json"
  | "empty"
  | "aborted"
  | "unknown";

export class SpotifyApiError extends Error {
  readonly code: SpotifyApiErrorCode;
  readonly status: number | null;
  readonly userMessage: string;
  readonly retryable: boolean;
  readonly retryAfterSeconds: number | null;

  constructor(input: {
    code: SpotifyApiErrorCode;
    status?: number | null;
    userMessage: string;
    retryable?: boolean;
    retryAfterSeconds?: number | null;
    cause?: unknown;
  }) {
    super(
      input.userMessage,
      input.cause !== undefined ? { cause: input.cause } : undefined,
    );
    this.name = "SpotifyApiError";
    this.code = input.code;
    this.status = input.status ?? null;
    this.userMessage = input.userMessage;
    this.retryable = input.retryable ?? false;
    this.retryAfterSeconds = input.retryAfterSeconds ?? null;
  }
}

export interface SpotifyApiClientOptions {
  getAccessToken: () => Promise<string>;
  /** Invocado ante 401 antes del reintento único. */
  onUnauthorized?: (() => Promise<void>) | undefined;
  fetchImpl?: typeof fetch | undefined;
  baseUrl?: string | undefined;
}

export interface SpotifyRequestOptions {
  signal?: AbortSignal;
  /** Si true, 204 / body vacío no lanzan error. */
  allowEmpty?: boolean;
  method?: "GET" | "PUT" | "POST" | "DELETE";
  /** Query string ya codificada, sin `?` inicial. */
  query?: string;
  body?: string | null;
  contentType?: string;
}
