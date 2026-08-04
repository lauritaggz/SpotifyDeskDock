import { AuthError } from "@/auth/auth.types";

export function authErrorFromSpotifyDeny(description?: string | null): AuthError {
  return new AuthError({
    code: "authorization_denied",
    userMessage: "La autorización fue cancelada.",
    ...(description ? { technicalMessage: description } : {}),
    retryable: true,
    recoveryAction: "login",
  });
}

export function authErrorStateMismatch(): AuthError {
  return new AuthError({
    code: "state_mismatch",
    userMessage: "La autorización no es válida. Inténtalo de nuevo.",
    technicalMessage: "OAuth state mismatch",
    retryable: true,
    recoveryAction: "login",
  });
}

export function authErrorPkceMissing(): AuthError {
  return new AuthError({
    code: "pkce_missing",
    userMessage: "No encontramos el intento de conexión. Vuelve a conectar Spotify.",
    retryable: true,
    recoveryAction: "login",
  });
}

export function authErrorPkceExpired(): AuthError {
  return new AuthError({
    code: "pkce_expired",
    userMessage: "La autorización tardó demasiado. Vuelve a conectar Spotify.",
    retryable: true,
    recoveryAction: "login",
  });
}

export function authErrorCallbackInvalid(detail?: string): AuthError {
  return new AuthError({
    code: "callback_invalid",
    userMessage: "No se pudo completar la autorización.",
    ...(detail ? { technicalMessage: detail } : {}),
    retryable: true,
    recoveryAction: "login",
  });
}
