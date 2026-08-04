/** Tipos de comandos de reproducción (Sprint 3). */

export type PlayerCommandType =
  | "resume"
  | "pause"
  | "next"
  | "previous"
  | "seek"
  | "volume"
  | "shuffle"
  | "repeat"
  | "transfer";

export type PlayerCommandErrorCode =
  | "no_active_device"
  | "device_restricted"
  | "device_unavailable"
  | "action_disallowed"
  | "premium_required"
  | "unauthorized"
  | "forbidden"
  | "rate_limited"
  | "invalid_request"
  | "network_error"
  | "spotify_unavailable"
  | "aborted"
  | "unknown";

export interface PlayerCommandError {
  code: PlayerCommandErrorCode;
  userMessage: string;
  retryable: boolean;
  httpStatus: number | null;
  retryAfterSeconds: number | null;
  command: PlayerCommandType;
}

export interface CommandState {
  pending: ReadonlySet<PlayerCommandType>;
  lastSucceededAt: number | null;
  lastError: PlayerCommandError | null;
}

export type SeekInteractionState =
  | { kind: "idle" }
  | { kind: "dragging"; valueMs: number }
  | { kind: "submitting"; valueMs: number };

export type VolumeInteractionState =
  | { kind: "idle"; confirmed: number | null }
  | { kind: "editing"; draft: number }
  | { kind: "submitting"; draft: number };

export interface SafeCommandDiagnostics {
  lastCommandType: PlayerCommandType | null;
  lastCommandStatus: "idle" | "pending" | "success" | "error" | null;
  lastCommandAt: string | null;
  lastCommandHttpStatus: number | null;
  lastCommandErrorCode: PlayerCommandErrorCode | null;
  commandQueueLength: number;
  commandPendingTypes: PlayerCommandType[];
  commandsBlockedUntil: string | null;
  optimisticStateActive: boolean;
  seekInteractionState: SeekInteractionState["kind"];
  volumeInteractionState: VolumeInteractionState["kind"];
  activeDeviceSupportsVolume: boolean | null;
  activeDeviceRestricted: boolean | null;
}
