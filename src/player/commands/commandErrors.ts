import type {
  PlayerCommandError,
  PlayerCommandErrorCode,
  PlayerCommandType,
} from "@/player/commands/command.types";
import { SpotifyApiError } from "@/spotify/spotifyApi.types";

export function mapCommandError(
  error: unknown,
  command: PlayerCommandType,
): PlayerCommandError {
  if (error instanceof SpotifyApiError) {
    let code: PlayerCommandErrorCode = "unknown";
    if (error.code === "unauthorized") {
      code = "unauthorized";
    } else if (error.code === "forbidden") {
      code = error.userMessage.toLowerCase().includes("premium")
        ? "premium_required"
        : "forbidden";
    } else if (error.code === "rate_limited") {
      code = "rate_limited";
    } else if (error.code === "network_error") {
      code = "network_error";
    } else if (error.code === "server_error") {
      code = "spotify_unavailable";
    } else if (error.code === "aborted") {
      code = "aborted";
    } else if (error.status === 404) {
      code = "device_unavailable";
    } else if (error.status === 400) {
      code = "invalid_request";
    } else if (error.code === "invalid_json" || error.code === "empty") {
      // Un parseo fallido en comando no debe mostrarse como error de playback.
      code = "unknown";
      return {
        code,
        userMessage: "No se pudo completar el comando.",
        retryable: true,
        httpStatus: error.status,
        retryAfterSeconds: error.retryAfterSeconds,
        command,
      };
    }

    return {
      code,
      userMessage: error.userMessage,
      retryable: error.retryable,
      httpStatus: error.status,
      retryAfterSeconds: error.retryAfterSeconds,
      command,
    };
  }

  if (error instanceof Error && error.name === "AbortError") {
    return {
      code: "aborted",
      userMessage: "Comando cancelado.",
      retryable: false,
      httpStatus: null,
      retryAfterSeconds: null,
      command,
    };
  }

  return {
    code: "unknown",
    userMessage: "No se pudo completar el comando.",
    retryable: true,
    httpStatus: null,
    retryAfterSeconds: null,
    command,
  };
}

export function commandDevLog(
  level: "info" | "warn",
  message: string,
  extra?: Record<string, unknown>,
): void {
  if (!import.meta.env.DEV) {
    return;
  }
  const line = `[player-command] ${message}`;
  if (level === "warn") {
    console.warn(line, extra ?? "");
    return;
  }
  // eslint-disable-next-line no-console -- logs seguros DEV
  console.info(line, extra ?? "");
}

export function nextRepeatState(
  current: "off" | "track" | "context" | "unknown",
  canContext: boolean,
  canTrack: boolean,
): "off" | "track" | "context" | null {
  const order: Array<"off" | "context" | "track"> = ["off", "context", "track"];
  const start = current === "context" ? 1 : current === "track" ? 2 : 0;
  for (let i = 1; i <= 3; i += 1) {
    const candidate = order[(start + i) % 3]!;
    if (candidate === "off") {
      return "off";
    }
    if (candidate === "context" && canContext) {
      return "context";
    }
    if (candidate === "track" && canTrack) {
      return "track";
    }
  }
  return null;
}
