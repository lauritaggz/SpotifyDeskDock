import { AuthError, REFRESH_SKEW_MS, type SpotifyTokenBundle } from "@/auth/auth.types";
import type { AuthStorage } from "@/auth/authStorage";
import { refreshAccessToken } from "@/auth/spotifyAuthClient";

export type SessionInvalidatedReason = "refresh_invalid" | "cleared";

export interface TokenManagerOptions {
  clientId: string;
  storage: AuthStorage;
  fetchImpl?: typeof fetch | undefined;
  now?: (() => number) | undefined;
  onBundleChange?: ((bundle: SpotifyTokenBundle | null) => void) | undefined;
  onSessionInvalidated?: ((reason: SessionInvalidatedReason) => void) | undefined;
}

export class TokenManager {
  private bundle: SpotifyTokenBundle | null = null;
  private refreshInFlight: Promise<string> | null = null;
  private lastRefreshAt: number | null = null;
  private readonly clientId: string;
  private readonly storage: AuthStorage;
  private readonly fetchImpl: typeof fetch | undefined;
  private readonly now: () => number;
  private readonly onBundleChange:
    ((bundle: SpotifyTokenBundle | null) => void) | undefined;
  private readonly onSessionInvalidated:
    ((reason: SessionInvalidatedReason) => void) | undefined;
  private timerId: ReturnType<typeof setTimeout> | null = null;

  constructor(options: TokenManagerOptions) {
    this.clientId = options.clientId;
    this.storage = options.storage;
    this.fetchImpl = options.fetchImpl;
    this.now = options.now ?? (() => Date.now());
    this.onBundleChange = options.onBundleChange;
    this.onSessionInvalidated = options.onSessionInvalidated;
  }

  getBundle(): SpotifyTokenBundle | null {
    return this.bundle;
  }

  getLastRefreshAt(): number | null {
    return this.lastRefreshAt;
  }

  async hydrate(bundle: SpotifyTokenBundle | null): Promise<void> {
    this.bundle = bundle;
    this.scheduleRefresh();
    this.onBundleChange?.(bundle);
  }

  async setBundle(bundle: SpotifyTokenBundle): Promise<void> {
    this.bundle = bundle;
    await this.storage.save(bundle);
    this.scheduleRefresh();
    this.onBundleChange?.(bundle);
  }

  async clear(): Promise<void> {
    this.bundle = null;
    this.refreshInFlight = null;
    this.clearTimer();
    await this.storage.clear();
    this.onBundleChange?.(null);
  }

  needsRefresh(skewMs = REFRESH_SKEW_MS): boolean {
    if (!this.bundle) {
      return false;
    }
    return this.bundle.accessTokenExpiresAt - this.now() <= skewMs;
  }

  async getValidAccessToken(): Promise<string> {
    if (!this.bundle) {
      throw new AuthError({
        code: "session_expired",
        userMessage: "La sesión ya no es válida. Conecta Spotify nuevamente.",
        retryable: true,
        recoveryAction: "login",
      });
    }
    if (!this.needsRefresh()) {
      return this.bundle.accessToken;
    }
    return this.refresh();
  }

  async refreshIfNeeded(): Promise<void> {
    if (this.needsRefresh()) {
      await this.refresh();
    }
  }

  async refresh(): Promise<string> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }

    const current = this.bundle;
    if (!current) {
      throw new AuthError({
        code: "session_expired",
        userMessage: "La sesión ya no es válida. Conecta Spotify nuevamente.",
        retryable: true,
        recoveryAction: "login",
      });
    }

    this.refreshInFlight = (async () => {
      try {
        const next = await refreshAccessToken({
          clientId: this.clientId,
          refreshToken: current.refreshToken,
          previous: current,
          ...(this.fetchImpl ? { fetchImpl: this.fetchImpl } : {}),
        });
        this.lastRefreshAt = this.now();
        await this.setBundle(next);
        return next.accessToken;
      } catch (error) {
        if (
          error instanceof AuthError &&
          (error.code === "token_refresh_failed" || error.code === "session_expired") &&
          error.recoveryAction === "login"
        ) {
          await this.clear();
          this.onSessionInvalidated?.("refresh_invalid");
        }
        throw error;
      } finally {
        this.refreshInFlight = null;
      }
    })();

    return this.refreshInFlight;
  }

  private clearTimer(): void {
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  private scheduleRefresh(): void {
    this.clearTimer();
    if (!this.bundle) {
      return;
    }
    const rawDelay = this.bundle.accessTokenExpiresAt - this.now() - REFRESH_SKEW_MS;
    const delay = Math.min(Math.max(5_000, rawDelay), 2_147_000_000);
    this.timerId = setTimeout(() => {
      void this.refresh().catch(() => {
        // Errores de red: recuperables; no bucle.
      });
    }, delay);
  }

  dispose(): void {
    this.clearTimer();
  }
}
