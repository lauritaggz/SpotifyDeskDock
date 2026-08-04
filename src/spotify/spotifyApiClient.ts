import type { SpotifyDevice } from "@/devices/devices.types";
import type { PlaybackApiResult } from "@/playback/playback.types";
import { mapPlaybackApiPayload, mapSpotifyDevices } from "@/spotify/playerApi.mapper";
import { mapSpotifyProfile } from "@/spotify/profile.mapper";
import type { SpotifyUserProfile } from "@/spotify/profile.types";
import {
  type SpotifyApiClientOptions,
  SpotifyApiError,
  type SpotifyRequestOptions,
} from "@/spotify/spotifyApi.types";
import {
  clampVolume,
  parseRetryAfterSeconds,
  responseHasBody,
} from "@/spotify/spotifyHelpers";

const DEFAULT_BASE = "https://api.spotify.com/v1";

/** Contrato de lectura del Player API (Sprint 2). */
export interface SpotifyPlayerApi {
  getPlaybackState(options?: { signal?: AbortSignal }): Promise<PlaybackApiResult>;
  getAvailableDevices(options?: { signal?: AbortSignal }): Promise<SpotifyDevice[]>;
}

/** Contrato de comandos (Sprint 3). */
export interface SpotifyPlayerCommandApi {
  resume(options?: { deviceId?: string; signal?: AbortSignal }): Promise<void>;
  pause(options?: { deviceId?: string; signal?: AbortSignal }): Promise<void>;
  next(options?: { deviceId?: string; signal?: AbortSignal }): Promise<void>;
  previous(options?: { deviceId?: string; signal?: AbortSignal }): Promise<void>;
  seek(
    positionMs: number,
    options?: { deviceId?: string; signal?: AbortSignal },
  ): Promise<void>;
  setVolume(
    volumePercent: number,
    options?: { deviceId?: string; signal?: AbortSignal },
  ): Promise<void>;
  setShuffle(
    enabled: boolean,
    options?: { deviceId?: string; signal?: AbortSignal },
  ): Promise<void>;
  setRepeat(
    state: "off" | "track" | "context",
    options?: { deviceId?: string; signal?: AbortSignal },
  ): Promise<void>;
  transferPlayback(deviceId: string, options?: { signal?: AbortSignal }): Promise<void>;
}

function deviceQuery(deviceId: string | undefined): string | undefined {
  if (!deviceId) {
    return undefined;
  }
  return `device_id=${encodeURIComponent(deviceId)}`;
}

export class SpotifyApiClient implements SpotifyPlayerApi, SpotifyPlayerCommandApi {
  private readonly getAccessToken: () => Promise<string>;
  private readonly onUnauthorized: (() => Promise<void>) | undefined;
  private readonly fetchImpl: typeof fetch;
  private readonly baseUrl: string;

  constructor(options: SpotifyApiClientOptions) {
    this.getAccessToken = options.getAccessToken;
    this.onUnauthorized = options.onUnauthorized;
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE;
  }

  async getCurrentUserProfile(): Promise<SpotifyUserProfile> {
    const raw = await this.requestJson<Record<string, unknown>>("/me");
    return mapSpotifyProfile(raw);
  }

  async getPlaybackState(options?: { signal?: AbortSignal }): Promise<PlaybackApiResult> {
    const requestOptions: SpotifyRequestOptions = { allowEmpty: true };
    if (options?.signal) {
      requestOptions.signal = options.signal;
    }
    const raw = await this.requestJson<unknown | null>(
      "/me/player?additional_types=track,episode",
      requestOptions,
    );
    if (raw === null) {
      return { kind: "none" };
    }
    return mapPlaybackApiPayload(raw);
  }

  async getAvailableDevices(options?: {
    signal?: AbortSignal;
  }): Promise<SpotifyDevice[]> {
    const requestOptions: SpotifyRequestOptions = {};
    if (options?.signal) {
      requestOptions.signal = options.signal;
    }
    const raw = await this.requestJson<unknown>("/me/player/devices", requestOptions);
    return mapSpotifyDevices(raw);
  }

  async resume(options?: { deviceId?: string; signal?: AbortSignal }): Promise<void> {
    await this.requestEmpty("/me/player/play", {
      method: "PUT",
      query: deviceQuery(options?.deviceId),
      signal: options?.signal,
    });
  }

  async pause(options?: { deviceId?: string; signal?: AbortSignal }): Promise<void> {
    await this.requestEmpty("/me/player/pause", {
      method: "PUT",
      query: deviceQuery(options?.deviceId),
      signal: options?.signal,
    });
  }

  async next(options?: { deviceId?: string; signal?: AbortSignal }): Promise<void> {
    await this.requestEmpty("/me/player/next", {
      method: "POST",
      query: deviceQuery(options?.deviceId),
      signal: options?.signal,
    });
  }

  async previous(options?: { deviceId?: string; signal?: AbortSignal }): Promise<void> {
    await this.requestEmpty("/me/player/previous", {
      method: "POST",
      query: deviceQuery(options?.deviceId),
      signal: options?.signal,
    });
  }

  async seek(
    positionMs: number,
    options?: { deviceId?: string; signal?: AbortSignal },
  ): Promise<void> {
    const position = Math.max(0, Math.floor(positionMs));
    const parts = [`position_ms=${position}`];
    const device = deviceQuery(options?.deviceId);
    if (device) {
      parts.push(device);
    }
    await this.requestEmpty("/me/player/seek", {
      method: "PUT",
      query: parts.join("&"),
      signal: options?.signal,
    });
  }

  async setVolume(
    volumePercent: number,
    options?: { deviceId?: string; signal?: AbortSignal },
  ): Promise<void> {
    const volume = Math.floor(clampVolume(volumePercent));
    const parts = [`volume_percent=${volume}`];
    const device = deviceQuery(options?.deviceId);
    if (device) {
      parts.push(device);
    }
    await this.requestEmpty("/me/player/volume", {
      method: "PUT",
      query: parts.join("&"),
      signal: options?.signal,
    });
  }

  async setShuffle(
    enabled: boolean,
    options?: { deviceId?: string; signal?: AbortSignal },
  ): Promise<void> {
    const parts = [`state=${enabled ? "true" : "false"}`];
    const device = deviceQuery(options?.deviceId);
    if (device) {
      parts.push(device);
    }
    await this.requestEmpty("/me/player/shuffle", {
      method: "PUT",
      query: parts.join("&"),
      signal: options?.signal,
    });
  }

  async setRepeat(
    state: "off" | "track" | "context",
    options?: { deviceId?: string; signal?: AbortSignal },
  ): Promise<void> {
    const parts = [`state=${state}`];
    const device = deviceQuery(options?.deviceId);
    if (device) {
      parts.push(device);
    }
    await this.requestEmpty("/me/player/repeat", {
      method: "PUT",
      query: parts.join("&"),
      signal: options?.signal,
    });
  }

  async transferPlayback(
    deviceId: string,
    options?: { signal?: AbortSignal },
  ): Promise<void> {
    if (!deviceId.trim()) {
      throw new SpotifyApiError({
        code: "unknown",
        status: 400,
        userMessage: "El dispositivo no es válido.",
        retryable: false,
      });
    }
    await this.requestEmpty("/me/player", {
      method: "PUT",
      body: JSON.stringify({ device_ids: [deviceId] }),
      contentType: "application/json",
      signal: options?.signal,
    });
  }

  /** Expuesto para pruebas de construcción de requests. */
  buildCommandUrl(path: string, query?: string): string {
    return query ? `${this.baseUrl}${path}?${query}` : `${this.baseUrl}${path}`;
  }

  private async requestEmpty(
    path: string,
    options: {
      method: "PUT" | "POST";
      query?: string | undefined;
      body?: string | null | undefined;
      contentType?: string | undefined;
      signal?: AbortSignal | undefined;
    },
  ): Promise<void> {
    if (options.signal?.aborted) {
      throw new SpotifyApiError({
        code: "aborted",
        userMessage: "Solicitud cancelada.",
        retryable: false,
      });
    }

    const token = await this.getAccessToken();
    const url = options.query
      ? `${this.baseUrl}${path}?${options.query}`
      : `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    };
    if (options.contentType) {
      headers["Content-Type"] = options.contentType;
    }

    const init: RequestInit = {
      method: options.method,
      headers,
    };
    if (options.signal) {
      init.signal = options.signal;
    }
    if (options.body != null) {
      init.body = options.body;
    }

    let response: Response;
    try {
      response = await this.fetchImpl(url, init);
    } catch (cause) {
      if (
        options.signal?.aborted ||
        (cause instanceof DOMException && cause.name === "AbortError") ||
        (cause instanceof Error && cause.name === "AbortError")
      ) {
        throw new SpotifyApiError({
          code: "aborted",
          userMessage: "Solicitud cancelada.",
          retryable: false,
          cause,
        });
      }
      throw new SpotifyApiError({
        code: "network_error",
        userMessage:
          "No pudimos contactar a Spotify. Revisa tu conexión e inténtalo otra vez.",
        retryable: true,
        cause,
      });
    }

    if (response.status === 401 && this.onUnauthorized) {
      await this.onUnauthorized();
      // Un único retry
      const retry = await this.fetchImpl(url, {
        ...init,
        headers: {
          ...headers,
          Authorization: `Bearer ${await this.getAccessToken()}`,
        },
      });
      if (retry.ok) {
        return;
      }
      const retryText = responseHasBody(retry) ? await retry.text() : "";
      throw this.mapHttpError(retry, retryText);
    }

    // Éxito de comando Player: no parsear body (204/200 vacío/etc.)
    if (response.ok) {
      return;
    }

    const text = responseHasBody(response) ? await response.text() : "";
    throw this.mapHttpError(response, text);
  }

  private async requestJson<T>(
    path: string,
    options: SpotifyRequestOptions = {},
    retried = false,
  ): Promise<T> {
    if (options.signal?.aborted) {
      throw new SpotifyApiError({
        code: "aborted",
        userMessage: "Solicitud cancelada.",
        retryable: false,
      });
    }

    const token = await this.getAccessToken();
    const url = options.query
      ? `${this.baseUrl}${path}?${options.query}`
      : `${this.baseUrl}${path}`;
    const method = options.method ?? "GET";
    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    };
    if (options.contentType) {
      headers["Content-Type"] = options.contentType;
    }

    const init: RequestInit = {
      method,
      headers,
    };
    if (options.signal) {
      init.signal = options.signal;
    }
    if (options.body != null && method !== "GET") {
      init.body = options.body;
    }

    let response: Response;
    try {
      response = await this.fetchImpl(url, init);
    } catch (cause) {
      if (
        options.signal?.aborted ||
        (cause instanceof DOMException && cause.name === "AbortError") ||
        (cause instanceof Error && cause.name === "AbortError")
      ) {
        throw new SpotifyApiError({
          code: "aborted",
          userMessage: "Solicitud cancelada.",
          retryable: false,
          cause,
        });
      }
      throw new SpotifyApiError({
        code: "network_error",
        userMessage:
          "No pudimos contactar a Spotify. Revisa tu conexión e inténtalo otra vez.",
        retryable: true,
        cause,
      });
    }

    if (response.status === 401 && !retried && this.onUnauthorized) {
      await this.onUnauthorized();
      return this.requestJson<T>(path, options, true);
    }

    if (!responseHasBody(response)) {
      if (options.allowEmpty || response.ok) {
        return null as T;
      }
      throw new SpotifyApiError({
        code: "empty",
        status: response.status,
        userMessage: "Spotify no devolvió datos.",
      });
    }

    if (response.status === 204 || response.status === 202 || response.status === 205) {
      if (options.allowEmpty) {
        return null as T;
      }
      throw new SpotifyApiError({
        code: "empty",
        status: response.status,
        userMessage: "Spotify no devolvió datos.",
      });
    }

    const text = await response.text();
    if (!response.ok) {
      throw this.mapHttpError(response, text);
    }

    if (!text.trim()) {
      if (options.allowEmpty) {
        return null as T;
      }
      throw new SpotifyApiError({
        code: "empty",
        status: response.status,
        userMessage: "Spotify no devolvió datos.",
      });
    }

    try {
      return JSON.parse(text) as T;
    } catch (cause) {
      // allowEmpty solo aplica a body vacío; JSON corrupto sigue siendo invalid_json.
      throw new SpotifyApiError({
        code: "invalid_json",
        status: response.status,
        userMessage: "Spotify devolvió una respuesta inválida.",
        cause,
      });
    }
  }

  private mapHttpError(response: Response, bodyText: string): SpotifyApiError {
    const status = response.status;
    let reason = "";
    let message = "";
    try {
      const parsed = JSON.parse(bodyText) as {
        error?: { message?: string; reason?: string };
      };
      message = parsed.error?.message?.toLowerCase() ?? "";
      reason = parsed.error?.reason?.toLowerCase() ?? "";
    } catch {
      // body no JSON
    }
    const quotaExceeded = message.includes("quota") || message.includes("exceeded");
    const premiumRequired = reason.includes("premium") || message.includes("premium");

    if (status === 401) {
      return new SpotifyApiError({
        code: "unauthorized",
        status,
        userMessage: "La sesión ya no es válida. Conecta Spotify nuevamente.",
        retryable: true,
      });
    }
    if (status === 403) {
      return new SpotifyApiError({
        code: "forbidden",
        status,
        userMessage: premiumRequired
          ? "Spotify no permitió controlar la reproducción. Verifica que la cuenta tenga Premium y esté autorizada para usar esta app."
          : "Spotify no permitió controlar la reproducción. Verifica que la cuenta tenga Premium y esté autorizada para usar esta app.",
        retryable: false,
      });
    }
    if (status === 404) {
      return new SpotifyApiError({
        code: "unknown",
        status,
        userMessage:
          "El dispositivo ya no está disponible. Abre Spotify en el dispositivo y vuelve a intentarlo.",
        retryable: true,
      });
    }
    if (status === 400) {
      return new SpotifyApiError({
        code: "unknown",
        status,
        userMessage: "La solicitud a Spotify no es válida.",
        retryable: false,
      });
    }
    if (status === 429) {
      const retryAfterSeconds = parseRetryAfterSeconds(
        response.headers.get("Retry-After"),
      );
      return new SpotifyApiError({
        code: "rate_limited",
        status,
        userMessage: quotaExceeded
          ? "Se ha excedido la cuota de la aplicación en Spotify. Revisa el Dashboard o espera e inténtalo más tarde."
          : "Spotify está limitando las peticiones. Espera un momento e inténtalo.",
        retryable: true,
        retryAfterSeconds,
      });
    }
    if (status >= 500) {
      return new SpotifyApiError({
        code: "server_error",
        status,
        userMessage: "Spotify no está disponible ahora. Inténtalo más tarde.",
        retryable: true,
      });
    }
    return new SpotifyApiError({
      code: "unknown",
      status,
      userMessage: "No se pudo completar la solicitud a Spotify.",
    });
  }
}
