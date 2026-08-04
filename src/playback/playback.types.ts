/** Modelos de reproducción (Sprint 2 — solo lectura). */

export type PlaybackItemType = "track" | "episode" | "unknown";

export interface PlaybackContent {
  id: string | null;
  uri: string | null;
  type: PlaybackItemType;
  title: string;
  creators: string[];
  secondaryText: string | null;
  artworkUrl: string | null;
  durationMs: number;
  explicit: boolean;
  spotifyUrl: string | null;
}

export interface PlaybackContext {
  type: "playlist" | "album" | "artist" | "show" | "unknown";
  uri: string | null;
  spotifyUrl: string | null;
}

export type RepeatState = "off" | "track" | "context" | "unknown";

export interface PlaybackCapabilities {
  canPause: boolean;
  canResume: boolean;
  canSeek: boolean;
  canSkipNext: boolean;
  canSkipPrevious: boolean;
  canToggleShuffle: boolean;
  canRepeatContext: boolean;
  canRepeatTrack: boolean;
  canTransfer: boolean;
}

export const DEFAULT_CAPABILITIES: PlaybackCapabilities = {
  canPause: true,
  canResume: true,
  canSeek: true,
  canSkipNext: true,
  canSkipPrevious: true,
  canToggleShuffle: true,
  canRepeatContext: true,
  canRepeatTrack: true,
  canTransfer: true,
};

export interface PlaybackState {
  content: PlaybackContent | null;
  device: import("@/devices/devices.types").SpotifyDevice | null;
  context: PlaybackContext | null;
  progressMs: number | null;
  isPlaying: boolean;
  shuffle: boolean;
  repeat: RepeatState;
  serverTimestamp: number | null;
  receivedAt: number;
  privateSession: boolean;
  capabilities: PlaybackCapabilities;
}

export type PlaybackStatus =
  "idle" | "loading" | "ready" | "none" | "stale" | "rate-limited" | "error";

export type PlaybackErrorCode =
  | "unauthorized"
  | "forbidden"
  | "rate_limited"
  | "network_error"
  | "invalid_response"
  | "spotify_unavailable"
  | "aborted"
  | "unknown";

export interface PlaybackError {
  code: PlaybackErrorCode;
  userMessage: string;
  retryable: boolean;
  httpStatus: number | null;
  retryAfterSeconds: number | null;
}

export type PlaybackApiResult =
  { kind: "active"; playback: PlaybackState } | { kind: "none" };

export interface SafePlaybackDiagnostics {
  playbackStatus: PlaybackStatus;
  playbackRequestAttempted: boolean;
  playbackLastSuccessAt: string | null;
  playbackLastErrorCode: PlaybackErrorCode | null;
  playbackLastHttpStatus: number | null;
  playbackPollIntervalMs: number | null;
  playbackRateLimitUntil: string | null;
  pageVisibility: "visible" | "hidden";
  online: boolean;
  activeItemType: PlaybackItemType | "none" | null;
  activeDeviceType: string | null;
}
