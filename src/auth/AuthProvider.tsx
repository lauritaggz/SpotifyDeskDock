import type { ReactNode } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { describeScopes } from "@/auth/auth.config";
import {
  authErrorCallbackInvalid,
  authErrorFromSpotifyDeny,
  authErrorPkceExpired,
  authErrorPkceMissing,
  authErrorStateMismatch,
} from "@/auth/auth.errors";
import {
  AuthError,
  type AuthErrorCode,
  type AuthErrorInfo,
  type AuthStatus,
  type ProfileStatus,
  REFRESH_WARN_AFTER_MS,
  type SpotifyTokenBundle,
} from "@/auth/auth.types";
import {
  type AuthStorage,
  clearPkceAttempt,
  createIndexedDbAuthStorage,
  isIndexedDbAvailable,
  isPkceAttemptExpired,
  isWebCryptoAvailable,
  loadPkceAttempt,
  sanitizeReturnTo,
  savePkceAttempt,
} from "@/auth/authStorage";
import { generateCodeChallenge, generateCodeVerifier, generateState } from "@/auth/pkce";
import { buildAuthorizeUrl, exchangeAuthorizationCode } from "@/auth/spotifyAuthClient";
import { TokenManager } from "@/auth/tokenManager";
import { type AppConfig, type DataMode, loadAppConfig, maskClientId } from "@/config/env";
import type { SpotifyUserProfile } from "@/spotify/profile.types";
import { SpotifyApiError } from "@/spotify/spotifyApi.types";
import { SpotifyApiClient } from "@/spotify/spotifyApiClient";

export interface SafeAuthDiagnostics {
  dataMode: DataMode;
  oauthConfigValid: boolean;
  authenticated: boolean;
  authStatus: AuthStatus;
  redirectUri: string;
  accessTokenExpiresInMinutes: number | null;
  refreshAvailable: boolean;
  scopes: string[];
  indexedDbAvailable: boolean;
  webCryptoAvailable: boolean;
  lastRefreshAt: string | null;
  profileLoaded: boolean;
  profileStatus: ProfileStatus;
  profileRequestAttempted: boolean;
  profileLastAttemptAt: string | null;
  profileErrorCode: AuthErrorCode | string | null;
  maskedClientId: string;
  refreshIssuedAt: string | null;
  reauthRecommendedAt: string | null;
}

export interface AuthContextValue {
  status: AuthStatus;
  dataMode: DataMode;
  profile: SpotifyUserProfile | null;
  profileStatus: ProfileStatus;
  profileError: AuthErrorInfo | null;
  error: AuthErrorInfo | null;
  config: AppConfig;
  scopesGranted: { id: string; label: string }[];
  accessTokenExpiresAt: number | null;
  refreshTokenIssuedAt: number | null;
  isAuthenticated: boolean;
  login: (returnTo?: string) => Promise<void>;
  logout: () => Promise<void>;
  handleCallback: (params: URLSearchParams) => Promise<{
    returnTo: string;
    profileLoaded: boolean;
  }>;
  loadProfile: () => Promise<boolean>;
  clearError: () => void;
  getDiagnostics: () => SafeAuthDiagnostics;
  /** Solo para tests / wiring interno — no usar en UI. */
  getValidAccessToken: () => Promise<string>;
  /** Cliente HTTP autorizado (perfil + player lectura). */
  getSpotifyApiClient: () => SpotifyApiClient | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const processedCodes = new Map<
  string,
  Promise<{ returnTo: string; profileLoaded: boolean }>
>();

/** Limpia el registro de códigos procesados (pruebas). */
// eslint-disable-next-line react-refresh/only-export-components
export function resetAuthCallbackCache(): void {
  processedCodes.clear();
}

function toErrorInfo(error: unknown): AuthErrorInfo {
  if (error instanceof AuthError) {
    return {
      code: error.code,
      userMessage: error.userMessage,
      ...(error.technicalMessage ? { technicalMessage: error.technicalMessage } : {}),
      retryable: error.retryable,
      recoveryAction: error.recoveryAction,
    };
  }
  if (error instanceof SpotifyApiError) {
    return {
      code:
        error.code === "forbidden"
          ? "spotify_forbidden"
          : error.code === "rate_limited"
            ? "spotify_rate_limited"
            : error.code === "network_error"
              ? "network_error"
              : error.code === "unauthorized"
                ? "session_expired"
                : "unknown",
      userMessage: error.userMessage,
      retryable: error.retryable,
      recoveryAction: error.code === "unauthorized" ? "login" : "retry",
    };
  }
  return {
    code: "unknown",
    userMessage: "Ocurrió un error inesperado.",
    retryable: true,
    recoveryAction: "retry",
  };
}

function devLog(level: "info" | "warn", message: string, extra?: object): void {
  if (!import.meta.env.DEV) {
    return;
  }
  if (level === "warn") {
    console.warn(message, extra ?? "");
    return;
  }
  // Logs temporales seguros de diagnóstico (Sprint 1).
  // eslint-disable-next-line no-console -- console.info permitido solo en DEV para perfil
  console.info(message);
}

export interface AuthProviderProps {
  children: ReactNode;
  /** Inyectable en pruebas. */
  configOverride?: AppConfig;
  storage?: AuthStorage;
  fetchImpl?: typeof fetch;
  /** Sustituye location.assign en login (tests). */
  navigateTo?: (url: string) => void;
}

function resolveFetchImpl(explicit?: typeof fetch): typeof fetch | undefined {
  if (explicit) {
    return explicit;
  }
  if (import.meta.env.VITE_ENABLE_E2E_OVERRIDES === "true") {
    const hooked = (window as Window & { __deskDockFetch?: typeof fetch })
      .__deskDockFetch;
    if (typeof hooked === "function") {
      return hooked;
    }
  }
  return undefined;
}

export function AuthProvider({
  children,
  configOverride,
  storage: storageProp,
  fetchImpl: fetchImplProp,
  navigateTo,
}: AuthProviderProps) {
  const config = configOverride ?? loadAppConfig();
  const fetchImpl = resolveFetchImpl(fetchImplProp);
  const storageRef = useRef(storageProp ?? createIndexedDbAuthStorage());
  const tokenManagerRef = useRef<TokenManager | null>(null);
  const apiClientRef = useRef<SpotifyApiClient | null>(null);
  const profileInFlightRef = useRef<Promise<void> | null>(null);
  const profileLoadedRef = useRef(false);
  const sessionReadyRef = useRef(config.dataMode !== "spotify");

  const [status, setStatus] = useState<AuthStatus>(
    config.dataMode === "mock" ? "mock" : "initializing",
  );
  const [profile, setProfile] = useState<SpotifyUserProfile | null>(null);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>("idle");
  const [profileError, setProfileError] = useState<AuthErrorInfo | null>(null);
  const [profileRequestAttempted, setProfileRequestAttempted] = useState(false);
  const [profileLastAttemptAt, setProfileLastAttemptAt] = useState<number | null>(null);
  const [error, setError] = useState<AuthErrorInfo | null>(null);
  const [bundleMeta, setBundleMeta] = useState<{
    expiresAt: number | null;
    refreshIssuedAt: number | null;
    scopes: string[];
  }>({ expiresAt: null, refreshIssuedAt: null, scopes: [] });
  const [sessionReady, setSessionReady] = useState(config.dataMode !== "spotify");

  const applyBundleMeta = useCallback((bundle: SpotifyTokenBundle | null) => {
    setBundleMeta({
      expiresAt: bundle?.accessTokenExpiresAt ?? null,
      refreshIssuedAt: bundle?.refreshTokenIssuedAt ?? null,
      scopes: bundle?.scope ?? [],
    });
  }, []);

  const ensureManagers = useCallback(() => {
    if (config.dataMode !== "spotify" || !config.spotifyClientId) {
      return null;
    }
    if (!tokenManagerRef.current) {
      tokenManagerRef.current = new TokenManager({
        clientId: config.spotifyClientId,
        storage: storageRef.current,
        ...(fetchImpl ? { fetchImpl } : {}),
        onBundleChange: applyBundleMeta,
        onSessionInvalidated: () => {
          setProfile(null);
          setProfileStatus("idle");
          setProfileError(null);
          setStatus("anonymous");
          setError({
            code: "session_expired",
            userMessage: "La sesión ya no es válida. Conecta Spotify nuevamente.",
            retryable: true,
            recoveryAction: "login",
          });
        },
      });
    }
    if (!apiClientRef.current) {
      apiClientRef.current = new SpotifyApiClient({
        getAccessToken: () => tokenManagerRef.current!.getValidAccessToken(),
        onUnauthorized: async () => {
          await tokenManagerRef.current!.refresh();
        },
        ...(fetchImpl ? { fetchImpl } : {}),
      });
    }
    return tokenManagerRef.current;
  }, [applyBundleMeta, config.dataMode, config.spotifyClientId, fetchImpl]);

  const loadProfile = useCallback(async (): Promise<boolean> => {
    if (profileInFlightRef.current) {
      await profileInFlightRef.current;
      return profileLoadedRef.current;
    }

    const run = (async (): Promise<boolean> => {
      const manager = ensureManagers();
      const client = apiClientRef.current;
      if (!manager || !client) {
        profileLoadedRef.current = false;
        setProfileStatus("error");
        setProfileError({
          code: "configuration_invalid",
          userMessage: "Falta configuración de Spotify.",
          retryable: false,
          recoveryAction: "settings",
        });
        return false;
      }

      setProfileStatus("loading");
      setProfileError(null);
      setProfileRequestAttempted(true);
      setProfileLastAttemptAt(Date.now());
      devLog("info", "[auth] profile request started");

      try {
        await manager.getValidAccessToken();
        const next = await client.getCurrentUserProfile();
        setProfile(next);
        setProfileStatus("loaded");
        setProfileError(null);
        profileLoadedRef.current = true;
        devLog("info", "[auth] profile request succeeded");
        return true;
      } catch (profileErr) {
        const info = toErrorInfo(profileErr);
        const httpStatus =
          profileErr instanceof SpotifyApiError ? profileErr.status : null;
        setProfile(null);
        setProfileStatus("error");
        setProfileError(info);
        profileLoadedRef.current = false;
        if (
          profileErr instanceof SpotifyApiError &&
          profileErr.code === "unauthorized" &&
          !tokenManagerRef.current?.getBundle()
        ) {
          setStatus("anonymous");
          setError(info);
        }
        devLog("warn", "[auth] profile request failed", {
          status: httpStatus,
          errorCode: info.code,
        });
        return false;
      }
    })();

    profileInFlightRef.current = run.then(() => undefined);
    try {
      return await run;
    } finally {
      profileInFlightRef.current = null;
    }
  }, [ensureManagers]);

  // Restauración de sesión (IndexedDB) — no carga perfil aquí.
  useEffect(() => {
    if (config.dataMode === "mock") {
      setStatus("mock");
      sessionReadyRef.current = true;
      setSessionReady(true);
      return;
    }

    let cancelled = false;

    const restore = async () => {
      setStatus("initializing");
      sessionReadyRef.current = false;
      setSessionReady(false);
      try {
        const manager = ensureManagers();
        if (!manager) {
          throw new AuthError({
            code: "configuration_invalid",
            userMessage:
              "Falta configuración de Spotify. Revisa las variables de entorno.",
            retryable: false,
            recoveryAction: "settings",
          });
        }
        const stored = await storageRef.current.load();
        if (cancelled) {
          return;
        }
        if (!stored) {
          setStatus((prev) => (prev === "initializing" ? "anonymous" : prev));
          return;
        }
        await manager.hydrate(stored);
        applyBundleMeta(stored);
        setStatus((prev) =>
          prev === "authorizing" || prev === "authenticated" ? prev : "authenticated",
        );
        setProfileStatus((prev) => (prev === "loaded" ? prev : "idle"));
        devLog("info", "[auth] session restored");
      } catch (restoreError) {
        await storageRef.current.clear();
        if (!cancelled) {
          setStatus("anonymous");
          setError(toErrorInfo(restoreError));
        }
      } finally {
        if (!cancelled) {
          sessionReadyRef.current = true;
          setSessionReady(true);
        }
      }
    };

    void restore();

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void tokenManagerRef.current?.refreshIfNeeded().catch(() => undefined);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      tokenManagerRef.current?.dispose();
    };
    // Solo reaccionar a modo/cliente; ensureManagers se estabiliza con esos valores.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.dataMode, config.spotifyClientId]);

  // Coordinación: sesión lista + authenticated + perfil idle → una carga.
  useEffect(() => {
    if (config.dataMode !== "spotify") {
      return;
    }
    if (!sessionReady) {
      return;
    }
    if (status !== "authenticated") {
      return;
    }
    if (profileStatus !== "idle") {
      return;
    }
    if (profile !== null) {
      return;
    }
    void loadProfile();
  }, [config.dataMode, sessionReady, status, profileStatus, profile, loadProfile]);

  const login = useCallback(
    async (returnTo = "/") => {
      if (config.dataMode !== "spotify" || !config.spotifyClientId) {
        throw new AuthError({
          code: "configuration_invalid",
          userMessage: "Falta configuración de Spotify. Revisa las variables de entorno.",
          retryable: false,
          recoveryAction: "settings",
        });
      }
      setError(null);
      setStatus("authorizing");
      const state = generateState();
      const codeVerifier = generateCodeVerifier();
      const codeChallenge = await generateCodeChallenge(codeVerifier);
      savePkceAttempt({
        state,
        codeVerifier,
        createdAt: Date.now(),
        returnTo: sanitizeReturnTo(returnTo),
      });
      const url = buildAuthorizeUrl({
        clientId: config.spotifyClientId,
        redirectUri: config.spotifyRedirectUri,
        state,
        codeChallenge,
      });
      const go =
        navigateTo ??
        ((href: string) => {
          const e2eNavigate = (
            window as Window & { __deskDockNavigate?: (url: string) => void }
          ).__deskDockNavigate;
          if (
            import.meta.env.VITE_ENABLE_E2E_OVERRIDES === "true" &&
            typeof e2eNavigate === "function"
          ) {
            e2eNavigate(href);
            return;
          }
          window.location.assign(href);
        });
      go(url);
    },
    [config.dataMode, config.spotifyClientId, config.spotifyRedirectUri, navigateTo],
  );

  const logout = useCallback(async () => {
    clearPkceAttempt();
    processedCodes.clear();
    profileInFlightRef.current = null;
    if (tokenManagerRef.current) {
      await tokenManagerRef.current.clear();
    } else {
      await storageRef.current.clear();
    }
    setProfile(null);
    setProfileStatus("idle");
    setProfileError(null);
    setProfileRequestAttempted(false);
    setProfileLastAttemptAt(null);
    profileLoadedRef.current = false;
    applyBundleMeta(null);
    setError(null);
    setStatus(config.dataMode === "mock" ? "mock" : "anonymous");
  }, [applyBundleMeta, config.dataMode]);

  const handleCallback = useCallback(
    async (
      params: URLSearchParams,
    ): Promise<{ returnTo: string; profileLoaded: boolean }> => {
      const code = params.get("code");
      if (code && processedCodes.has(code)) {
        return processedCodes.get(code)!;
      }

      setStatus("authorizing");
      setError(null);

      const oauthError = params.get("error");
      if (oauthError) {
        clearPkceAttempt();
        const denied = authErrorFromSpotifyDeny(params.get("error_description"));
        setError(toErrorInfo(denied));
        setStatus("error");
        throw denied;
      }

      if (!code) {
        clearPkceAttempt();
        const err = authErrorCallbackInvalid("missing code");
        setError(toErrorInfo(err));
        setStatus("error");
        throw err;
      }

      const state = params.get("state");
      if (!state) {
        clearPkceAttempt();
        const err = authErrorCallbackInvalid("missing state");
        setError(toErrorInfo(err));
        setStatus("error");
        throw err;
      }

      const attempt = loadPkceAttempt();
      if (!attempt) {
        clearPkceAttempt();
        const err = authErrorPkceMissing();
        setError(toErrorInfo(err));
        setStatus("error");
        throw err;
      }

      if (attempt.state !== state) {
        clearPkceAttempt();
        const err = authErrorStateMismatch();
        setError(toErrorInfo(err));
        setStatus("error");
        throw err;
      }

      if (isPkceAttemptExpired(attempt.createdAt)) {
        clearPkceAttempt();
        const err = authErrorPkceExpired();
        setError(toErrorInfo(err));
        setStatus("error");
        throw err;
      }

      if (!config.spotifyClientId) {
        clearPkceAttempt();
        const err = new AuthError({
          code: "configuration_invalid",
          userMessage: "Falta el Client ID de Spotify.",
          retryable: false,
          recoveryAction: "settings",
        });
        setError(toErrorInfo(err));
        setStatus("error");
        throw err;
      }

      const exchangePromise = (async (): Promise<{
        returnTo: string;
        profileLoaded: boolean;
      }> => {
        try {
          const bundle = await exchangeAuthorizationCode({
            clientId: config.spotifyClientId!,
            redirectUri: config.spotifyRedirectUri,
            code,
            codeVerifier: attempt.codeVerifier,
            ...(fetchImpl ? { fetchImpl } : {}),
          });
          clearPkceAttempt();
          const manager = ensureManagers();
          if (!manager) {
            throw new AuthError({
              code: "configuration_invalid",
              userMessage: "Falta configuración de Spotify.",
              retryable: false,
              recoveryAction: "settings",
            });
          }
          await manager.setBundle(bundle);
          setProfileStatus("idle");
          setProfile(null);
          profileLoadedRef.current = false;
          setStatus("authenticated");
          sessionReadyRef.current = true;
          setSessionReady(true);
          const profileLoaded = await loadProfile();
          return { returnTo: attempt.returnTo, profileLoaded };
        } catch (exchangeError) {
          clearPkceAttempt();
          if (tokenManagerRef.current?.getBundle()) {
            setStatus("authenticated");
            sessionReadyRef.current = true;
            setSessionReady(true);
            return {
              returnTo: attempt.returnTo,
              profileLoaded: profileLoadedRef.current,
            };
          }
          const info = toErrorInfo(exchangeError);
          setError(info);
          setStatus("error");
          throw exchangeError;
        }
      })().finally(() => {
        window.setTimeout(() => {
          processedCodes.delete(code);
        }, 60_000);
      });

      processedCodes.set(code, exchangePromise);
      return exchangePromise;
    },
    [
      config.spotifyClientId,
      config.spotifyRedirectUri,
      ensureManagers,
      fetchImpl,
      loadProfile,
    ],
  );

  const getDiagnostics = useCallback((): SafeAuthDiagnostics => {
    const expiresAt = bundleMeta.expiresAt;
    const refreshIssuedAt = bundleMeta.refreshIssuedAt;
    return {
      dataMode: config.dataMode,
      oauthConfigValid:
        config.dataMode === "mock" ||
        Boolean(config.spotifyClientId && config.spotifyRedirectUri),
      authenticated: status === "authenticated" || status === "refreshing",
      authStatus: status,
      redirectUri: config.spotifyRedirectUri,
      accessTokenExpiresInMinutes:
        expiresAt !== null
          ? Math.max(0, Math.round((expiresAt - Date.now()) / 60_000))
          : null,
      refreshAvailable: Boolean(tokenManagerRef.current?.getBundle()?.refreshToken),
      scopes: bundleMeta.scopes,
      indexedDbAvailable: isIndexedDbAvailable(),
      webCryptoAvailable: isWebCryptoAvailable(),
      lastRefreshAt: tokenManagerRef.current?.getLastRefreshAt()
        ? new Date(tokenManagerRef.current.getLastRefreshAt()!).toISOString()
        : null,
      profileLoaded: profileStatus === "loaded" && profile !== null,
      profileStatus,
      profileRequestAttempted,
      profileLastAttemptAt: profileLastAttemptAt
        ? new Date(profileLastAttemptAt).toISOString()
        : null,
      profileErrorCode: profileError?.code ?? null,
      maskedClientId: maskClientId(config.spotifyClientId),
      refreshIssuedAt: refreshIssuedAt ? new Date(refreshIssuedAt).toISOString() : null,
      reauthRecommendedAt: refreshIssuedAt
        ? new Date(refreshIssuedAt + REFRESH_WARN_AFTER_MS).toISOString()
        : null,
    };
  }, [
    bundleMeta,
    config,
    profile,
    profileError,
    profileLastAttemptAt,
    profileRequestAttempted,
    profileStatus,
    status,
  ]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      dataMode: config.dataMode,
      profile,
      profileStatus,
      profileError,
      error,
      config,
      scopesGranted: describeScopes(bundleMeta.scopes),
      accessTokenExpiresAt: bundleMeta.expiresAt,
      refreshTokenIssuedAt: bundleMeta.refreshIssuedAt,
      isAuthenticated: status === "authenticated" || status === "refreshing",
      login,
      logout,
      handleCallback,
      loadProfile,
      clearError: () => setError(null),
      getDiagnostics,
      getValidAccessToken: async () => {
        const manager = ensureManagers();
        if (!manager) {
          throw new AuthError({
            code: "configuration_invalid",
            userMessage: "Falta configuración de Spotify.",
            retryable: false,
            recoveryAction: "settings",
          });
        }
        setStatus((prev) => (prev === "authenticated" ? "refreshing" : prev));
        try {
          return await manager.getValidAccessToken();
        } finally {
          setStatus((prev) => (prev === "refreshing" ? "authenticated" : prev));
        }
      },
      getSpotifyApiClient: () => {
        ensureManagers();
        return apiClientRef.current;
      },
    }),
    [
      status,
      config,
      profile,
      profileStatus,
      profileError,
      error,
      bundleMeta,
      login,
      logout,
      handleCallback,
      loadProfile,
      getDiagnostics,
      ensureManagers,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth debe usarse dentro de AuthProvider");
  }
  return ctx;
}
