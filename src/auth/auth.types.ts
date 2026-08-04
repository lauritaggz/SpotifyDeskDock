export type AuthStatus =
  | "initializing"
  | "mock"
  | "anonymous"
  | "authorizing"
  | "authenticated"
  | "refreshing"
  | "error";

export type ProfileStatus = "idle" | "loading" | "loaded" | "error";

export type AuthErrorCode =
  | "configuration_invalid"
  | "authorization_denied"
  | "callback_invalid"
  | "state_mismatch"
  | "pkce_missing"
  | "pkce_expired"
  | "token_exchange_failed"
  | "token_refresh_failed"
  | "session_expired"
  | "network_error"
  | "spotify_forbidden"
  | "spotify_rate_limited"
  | "unknown";

export interface SpotifyTokenBundle {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  scope: string[];
  accessTokenExpiresAt: number;
  refreshTokenIssuedAt: number;
}

export interface AuthErrorInfo {
  code: AuthErrorCode;
  userMessage: string;
  technicalMessage?: string | undefined;
  retryable: boolean;
  recoveryAction: "login" | "retry" | "none" | "settings";
}

export class AuthError extends Error {
  readonly code: AuthErrorCode;
  readonly userMessage: string;
  readonly retryable: boolean;
  readonly recoveryAction: AuthErrorInfo["recoveryAction"];
  readonly technicalMessage?: string;

  constructor(info: AuthErrorInfo, options?: { cause?: unknown }) {
    super(
      info.userMessage,
      options?.cause !== undefined ? { cause: options.cause } : undefined,
    );
    this.name = "AuthError";
    this.code = info.code;
    this.userMessage = info.userMessage;
    this.retryable = info.retryable;
    this.recoveryAction = info.recoveryAction;
    if (info.technicalMessage !== undefined) {
      this.technicalMessage = info.technicalMessage;
    }
  }
}

export interface PkceAttempt {
  state: string;
  codeVerifier: string;
  createdAt: number;
  returnTo: string;
}

export const AUTH_STORAGE_KEYS = {
  pkceState: "desk-dock.auth.pkce.state",
  pkceVerifier: "desk-dock.auth.pkce.verifier",
  pkceCreatedAt: "desk-dock.auth.pkce.created-at",
  returnTo: "desk-dock.auth.return-to",
} as const;

export const SAFE_RETURN_PATHS = ["/", "/settings"] as const;

export const PKCE_TTL_MS = 10 * 60 * 1000;
export const REFRESH_SKEW_MS = 90 * 1000;
/** Advertencia suave ~11 meses tras emisión del refresh (política Spotify). */
export const REFRESH_WARN_AFTER_MS = 11 * 30 * 24 * 60 * 60 * 1000;
