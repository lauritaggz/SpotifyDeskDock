import type { PlaybackError, PlaybackErrorCode } from "@/playback/playback.types";
import { SpotifyApiError } from "@/spotify/spotifyApi.types";

export function mapToPlaybackError(error: unknown): PlaybackError {
  if (error instanceof SpotifyApiError) {
    const code: PlaybackErrorCode =
      error.code === "unauthorized"
        ? "unauthorized"
        : error.code === "forbidden"
          ? "forbidden"
          : error.code === "rate_limited"
            ? "rate_limited"
            : error.code === "network_error"
              ? "network_error"
              : error.code === "invalid_json" || error.code === "empty"
                ? "invalid_response"
                : error.code === "server_error"
                  ? "spotify_unavailable"
                  : error.code === "aborted"
                    ? "aborted"
                    : "unknown";

    return {
      code,
      userMessage:
        code === "forbidden"
          ? "Spotify no permitió leer la reproducción. Revisa Users Management y que el propietario mantenga Premium."
          : error.userMessage,
      retryable: error.retryable,
      httpStatus: error.status,
      retryAfterSeconds: error.retryAfterSeconds,
    };
  }

  if (error instanceof Error && error.name === "AbortError") {
    return {
      code: "aborted",
      userMessage: "Solicitud cancelada.",
      retryable: false,
      httpStatus: null,
      retryAfterSeconds: null,
    };
  }

  return {
    code: "unknown",
    userMessage: "No se pudo leer el estado de reproducción.",
    retryable: true,
    httpStatus: null,
    retryAfterSeconds: null,
  };
}

export function playbackDevLog(
  level: "info" | "warn",
  scope: "playback" | "devices",
  message: string,
  extra?: Record<string, unknown>,
): void {
  if (!import.meta.env.DEV) {
    return;
  }
  const line = `[${scope}] ${message}`;
  if (level === "warn") {
    console.warn(line, extra ?? "");
    return;
  }
  // eslint-disable-next-line no-console -- logs seguros de diagnóstico en DEV
  console.info(line, extra ?? "");
}
