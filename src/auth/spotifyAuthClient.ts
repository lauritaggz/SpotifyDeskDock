import { scopesAsParam } from "@/auth/auth.config";
import type { SpotifyTokenBundle } from "@/auth/auth.types";
import { AuthError } from "@/auth/auth.types";
import { normalizeTokenResponse } from "@/auth/authStorage";

const AUTHORIZE_URL = "https://accounts.spotify.com/authorize";
const TOKEN_URL = "https://accounts.spotify.com/api/token";

export interface AuthorizeParams {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  scopes?: readonly string[];
}

export function buildAuthorizeUrl(params: AuthorizeParams): string {
  const url = new URL(AUTHORIZE_URL);
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("scope", scopesAsParam(params.scopes));
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("code_challenge", params.codeChallenge);
  return url.toString();
}

async function parseTokenJson(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  if (!text) {
    return {};
  }
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new AuthError({
      code: "token_exchange_failed",
      userMessage: "Spotify devolvió una respuesta inválida.",
      retryable: true,
      recoveryAction: "retry",
    });
  }
}

function mapTokenHttpError(status: number, body: Record<string, unknown>): AuthError {
  const error = typeof body.error === "string" ? body.error : "";
  if (status === 400 && (error === "invalid_grant" || error === "invalid_client")) {
    return new AuthError({
      code: "session_expired",
      userMessage: "La sesión ya no es válida. Conecta Spotify nuevamente.",
      technicalMessage: error,
      retryable: true,
      recoveryAction: "login",
    });
  }
  if (status === 429) {
    return new AuthError({
      code: "spotify_rate_limited",
      userMessage:
        "Spotify está limitando las peticiones. Espera un momento e inténtalo.",
      retryable: true,
      recoveryAction: "retry",
    });
  }
  if (status >= 500) {
    return new AuthError({
      code: "network_error",
      userMessage:
        "No pudimos contactar a Spotify. Revisa tu conexión e inténtalo otra vez.",
      retryable: true,
      recoveryAction: "retry",
    });
  }
  return new AuthError({
    code: "token_exchange_failed",
    userMessage: "No se pudo completar la autorización con Spotify.",
    technicalMessage: error || `HTTP ${status}`,
    retryable: true,
    recoveryAction: "login",
  });
}

export async function exchangeAuthorizationCode(input: {
  clientId: string;
  redirectUri: string;
  code: string;
  codeVerifier: string;
  fetchImpl?: typeof fetch;
}): Promise<SpotifyTokenBundle> {
  const fetchImpl = input.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: input.code,
        redirect_uri: input.redirectUri,
        client_id: input.clientId,
        code_verifier: input.codeVerifier,
      }),
    });
  } catch (cause) {
    throw new AuthError(
      {
        code: "network_error",
        userMessage:
          "No pudimos contactar a Spotify. Revisa tu conexión e inténtalo otra vez.",
        retryable: true,
        recoveryAction: "retry",
      },
      { cause },
    );
  }

  const json = await parseTokenJson(response);
  if (!response.ok) {
    throw mapTokenHttpError(response.status, json);
  }
  try {
    return normalizeTokenResponse(json, null);
  } catch (cause) {
    throw new AuthError(
      {
        code: "token_exchange_failed",
        userMessage: "No se pudo completar la autorización con Spotify.",
        retryable: true,
        recoveryAction: "login",
      },
      { cause },
    );
  }
}

export async function refreshAccessToken(input: {
  clientId: string;
  refreshToken: string;
  previous?: SpotifyTokenBundle | null;
  fetchImpl?: typeof fetch;
}): Promise<SpotifyTokenBundle> {
  const fetchImpl = input.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: input.refreshToken,
        client_id: input.clientId,
      }),
    });
  } catch (cause) {
    throw new AuthError(
      {
        code: "network_error",
        userMessage:
          "No pudimos contactar a Spotify. Revisa tu conexión e inténtalo otra vez.",
        retryable: true,
        recoveryAction: "retry",
      },
      { cause },
    );
  }

  const json = await parseTokenJson(response);
  if (!response.ok) {
    const mapped = mapTokenHttpError(response.status, json);
    if (mapped.code === "session_expired") {
      throw new AuthError({
        code: "token_refresh_failed",
        userMessage: "La sesión ya no es válida. Conecta Spotify nuevamente.",
        ...(mapped.technicalMessage ? { technicalMessage: mapped.technicalMessage } : {}),
        retryable: true,
        recoveryAction: "login",
      });
    }
    throw new AuthError({
      code: "token_refresh_failed",
      userMessage: mapped.userMessage,
      ...(mapped.technicalMessage ? { technicalMessage: mapped.technicalMessage } : {}),
      retryable: mapped.retryable,
      recoveryAction: mapped.recoveryAction,
    });
  }

  try {
    return normalizeTokenResponse(json, input.previous ?? null);
  } catch (cause) {
    throw new AuthError(
      {
        code: "token_refresh_failed",
        userMessage: "No se pudo renovar la sesión de Spotify.",
        retryable: true,
        recoveryAction: "retry",
      },
      { cause },
    );
  }
}
