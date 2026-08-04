/** Modelos de dispositivos Spotify Connect (Sprint 2 — solo lectura). */

export interface SpotifyDevice {
  id: string | null;
  name: string;
  type: string;
  isActive: boolean;
  isPrivateSession: boolean;
  isRestricted: boolean;
  volumePercent: number | null;
  supportsVolume: boolean;
}

export type DevicesStatus =
  "idle" | "loading" | "ready" | "empty" | "rate-limited" | "error";

export interface DevicesError {
  code: import("@/playback/playback.types").PlaybackErrorCode;
  userMessage: string;
  retryable: boolean;
  httpStatus: number | null;
  retryAfterSeconds: number | null;
}

export interface SafeDevicesDiagnostics {
  devicesStatus: DevicesStatus;
  devicesCount: number;
  devicesLastSuccessAt: string | null;
  devicesLastErrorCode: import("@/playback/playback.types").PlaybackErrorCode | null;
  devicesPollIntervalMs: number | null;
}
