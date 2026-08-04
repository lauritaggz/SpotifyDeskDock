export type DataMode = "mock" | "spotify";

export type AppEnvironment = "development" | "staging" | "production";

export interface AppConfig {
  appEnv: AppEnvironment;
  dataMode: DataMode;
  spotifyClientId: string | null;
  spotifyRedirectUri: string;
  spotifyPostLogoutPath: string;
  enableDebugPanel: boolean;
  mockScenario: string;
  appVersion: string;
  /** @deprecated usar dataMode === "mock" */
  enableMocks: boolean;
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === "") {
    return fallback;
  }
  return value === "true" || value === "1";
}

function parseAppEnv(value: string | undefined): AppEnvironment {
  if (value === "staging" || value === "production" || value === "development") {
    return value;
  }
  return "development";
}

function parseDataMode(
  value: string | undefined,
  enableMocksFallback: boolean,
): DataMode {
  if (value === "mock" || value === "spotify") {
    return value;
  }
  return enableMocksFallback ? "mock" : "spotify";
}

/** Rechaza localhost; acepta 127.0.0.1 (loopback) o HTTPS. */
export function assertValidRedirectUri(uri: string): void {
  let parsed: URL;
  try {
    parsed = new URL(uri);
  } catch {
    throw new ConfigError(`VITE_SPOTIFY_REDIRECT_URI no es una URL válida: ${uri}`);
  }

  if (parsed.hostname === "localhost") {
    throw new ConfigError(
      "No uses localhost como redirect URI. Usa http://127.0.0.1:5173/callback",
    );
  }

  const isLoopback = parsed.hostname === "127.0.0.1";
  if (parsed.protocol === "http:" && !isLoopback) {
    throw new ConfigError(
      "HTTP solo está permitido en loopback (127.0.0.1). En producción usa HTTPS.",
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ConfigError("La redirect URI debe usar http o https.");
  }
}

function readE2eDataModeOverride(): DataMode | null {
  if (import.meta.env.VITE_ENABLE_E2E_OVERRIDES !== "true") {
    return null;
  }
  try {
    const value = sessionStorage.getItem("desk-dock.e2e.data-mode");
    if (value === "mock" || value === "spotify") {
      return value;
    }
  } catch {
    // sessionStorage no disponible
  }
  return null;
}

/**
 * Valida y normaliza la configuración de entorno.
 * Modo mock no exige Client ID. Nunca acepta Client Secret.
 */
export function loadAppConfig(): AppConfig {
  const enableMocksLegacy = parseBoolean(import.meta.env.VITE_ENABLE_MOCKS, true);
  const dataMode =
    readE2eDataModeOverride() ??
    parseDataMode(import.meta.env.VITE_DATA_MODE, enableMocksLegacy);
  const rawClientId = import.meta.env.VITE_SPOTIFY_CLIENT_ID?.trim() ?? "";
  const spotifyClientId = rawClientId.length > 0 ? rawClientId : null;
  const spotifyRedirectUri =
    import.meta.env.VITE_SPOTIFY_REDIRECT_URI?.trim() || "http://127.0.0.1:5173/callback";

  if (dataMode === "spotify") {
    if (spotifyClientId === null) {
      throw new ConfigError(
        "VITE_SPOTIFY_CLIENT_ID es obligatorio cuando VITE_DATA_MODE=spotify.",
      );
    }
    assertValidRedirectUri(spotifyRedirectUri);
  }

  // Intencionalmente no existe VITE_SPOTIFY_CLIENT_SECRET.

  return {
    appEnv: parseAppEnv(import.meta.env.VITE_APP_ENV),
    dataMode,
    spotifyClientId,
    spotifyRedirectUri,
    spotifyPostLogoutPath: import.meta.env.VITE_SPOTIFY_POST_LOGOUT_PATH?.trim() || "/",
    enableDebugPanel:
      import.meta.env.DEV && parseBoolean(import.meta.env.VITE_ENABLE_DEBUG_PANEL, true),
    mockScenario: import.meta.env.VITE_MOCK_SCENARIO || "playing",
    appVersion: "0.2.0-sprint1",
    enableMocks: dataMode === "mock",
  };
}

/** Construye config para pruebas sin leer import.meta.env completo. */
export function createAppConfig(
  partial: Partial<AppConfig> & Pick<AppConfig, "dataMode">,
): AppConfig {
  const spotifyRedirectUri =
    partial.spotifyRedirectUri ?? "http://127.0.0.1:5173/callback";
  if (partial.dataMode === "spotify") {
    if (!partial.spotifyClientId) {
      throw new ConfigError(
        "VITE_SPOTIFY_CLIENT_ID es obligatorio cuando VITE_DATA_MODE=spotify.",
      );
    }
    assertValidRedirectUri(spotifyRedirectUri);
  }
  return {
    appEnv: partial.appEnv ?? "development",
    dataMode: partial.dataMode,
    spotifyClientId: partial.spotifyClientId ?? null,
    spotifyRedirectUri,
    spotifyPostLogoutPath: partial.spotifyPostLogoutPath ?? "/",
    enableDebugPanel: partial.enableDebugPanel ?? false,
    mockScenario: partial.mockScenario ?? "playing",
    appVersion: partial.appVersion ?? "0.2.0-sprint1",
    enableMocks: partial.dataMode === "mock",
  };
}

export function maskClientId(clientId: string | null): string {
  if (!clientId) {
    return "—";
  }
  if (clientId.length <= 8) {
    return `${clientId.slice(0, 2)}…${clientId.slice(-2)}`;
  }
  return `${clientId.slice(0, 4)}…${clientId.slice(-4)}`;
}
