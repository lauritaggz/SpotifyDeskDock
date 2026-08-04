import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useAuth } from "@/auth/useAuth";
import { useDevices } from "@/devices/useDevices";
import { usePlayback } from "@/playback/usePlayback";
import type {
  CommandState,
  PlayerCommandError,
  PlayerCommandType,
  SafeCommandDiagnostics,
  SeekInteractionState,
  VolumeInteractionState,
} from "@/player/commands/command.types";
import {
  commandDevLog,
  mapCommandError,
  nextRepeatState,
} from "@/player/commands/commandErrors";
import { PlayerCommandQueue } from "@/player/commands/commandQueue";
import { resolvePreviousIntent } from "@/player/commands/previousOrRestart";
import { clampProgress, clampVolume } from "@/spotify/spotifyHelpers";

export interface PlayerCommandsContextValue {
  commandState: CommandState;
  seekInteraction: SeekInteractionState;
  volumeInteraction: VolumeInteractionState;
  transferringDeviceId: string | null;
  commandsBlockedUntil: number | null;
  resume: () => Promise<void>;
  pause: () => Promise<void>;
  next: () => Promise<void>;
  previous: () => Promise<void>;
  /** Previous inteligente: reinicia a 0 si progresó >3s, si no salta atrás. */
  previousOrRestart: () => Promise<void>;
  seek: (positionMs: number) => Promise<void>;
  beginSeekDrag: (valueMs: number) => void;
  updateSeekDrag: (valueMs: number) => void;
  commitSeek: (valueMs: number) => Promise<void>;
  cancelSeek: () => void;
  setVolume: (volumePercent: number) => Promise<void>;
  beginVolumeEdit: (value: number) => void;
  updateVolumeDraft: (value: number) => void;
  commitVolume: (value: number) => Promise<void>;
  toggleShuffle: () => Promise<void>;
  cycleRepeat: () => Promise<void>;
  transferTo: (deviceId: string) => Promise<void>;
  clearCommandError: () => void;
  getDiagnostics: () => SafeCommandDiagnostics;
}

const PlayerCommandsContext = createContext<PlayerCommandsContextValue | null>(null);

const RECONCILE_DELAY_MS = 300;
const RECONCILE_SECOND_MS = 1200;
const VOLUME_DEBOUNCE_MS = 300;
const SKIP_PENDING_TIMEOUT_MS = 3000;

async function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => resolve(), ms);
    signal?.addEventListener(
      "abort",
      () => {
        window.clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

function withDevice(
  signal: AbortSignal,
  deviceId: string | undefined,
): { signal: AbortSignal; deviceId?: string } {
  return deviceId ? { signal, deviceId } : { signal };
}

export function PlayerCommandsProvider({ children }: { children: ReactNode }) {
  const { dataMode, isAuthenticated, getSpotifyApiClient } = useAuth();
  const enabled = dataMode === "spotify" && isAuthenticated;
  const playbackApi = usePlayback();
  const devicesApi = useDevices();

  const queueRef = useRef(new PlayerCommandQueue());
  const [pending, setPending] = useState<Set<PlayerCommandType>>(new Set());
  const [lastSucceededAt, setLastSucceededAt] = useState<number | null>(null);
  const [lastError, setLastError] = useState<PlayerCommandError | null>(null);
  const [lastCommandType, setLastCommandType] = useState<PlayerCommandType | null>(null);
  const [lastCommandStatus, setLastCommandStatus] = useState<
    "idle" | "pending" | "success" | "error" | null
  >("idle");
  const [lastCommandAt, setLastCommandAt] = useState<number | null>(null);
  const [lastCommandHttpStatus, setLastCommandHttpStatus] = useState<number | null>(null);
  const [commandsBlockedUntil, setCommandsBlockedUntil] = useState<number | null>(null);
  const [seekInteraction, setSeekInteraction] = useState<SeekInteractionState>({
    kind: "idle",
  });
  const [volumeInteraction, setVolumeInteraction] = useState<VolumeInteractionState>({
    kind: "idle",
    confirmed: null,
  });
  const [transferringDeviceId, setTransferringDeviceId] = useState<string | null>(null);
  const [optimisticActive, setOptimisticActive] = useState(false);

  const volumeGenRef = useRef(0);
  const itemKeyRef = useRef<string | null>(null);
  const snapshotBeforeCommandRef = useRef(playbackApi.playback);
  const pendingPreviousAfterRestartRef = useRef(false);
  const restartItemKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const key =
      playbackApi.playback?.content?.id ?? playbackApi.playback?.content?.uri ?? null;
    if (
      seekInteraction.kind !== "idle" &&
      itemKeyRef.current !== null &&
      key !== itemKeyRef.current
    ) {
      setSeekInteraction({ kind: "idle" });
      playbackApi.setProgressOverride(null);
    }
    if (restartItemKeyRef.current !== null && key !== restartItemKeyRef.current) {
      pendingPreviousAfterRestartRef.current = false;
      restartItemKeyRef.current = null;
    }
    itemKeyRef.current = key;
  }, [
    playbackApi,
    playbackApi.playback?.content?.id,
    playbackApi.playback?.content?.uri,
    seekInteraction.kind,
  ]);

  useEffect(() => {
    const vol = playbackApi.playback?.device?.volumePercent ?? null;
    setVolumeInteraction((prev) =>
      prev.kind === "idle" ? { kind: "idle", confirmed: vol } : prev,
    );
  }, [playbackApi.playback?.device?.volumePercent]);

  useEffect(() => {
    if (!enabled) {
      queueRef.current.dispose();
      queueRef.current = new PlayerCommandQueue();
      setPending(new Set());
      setLastError(null);
      setTransferringDeviceId(null);
      setOptimisticActive(false);
    }
  }, [enabled]);

  useEffect(() => {
    return () => {
      queueRef.current.dispose();
      volumeGenRef.current += 1;
    };
  }, []);

  const markPending = useCallback((type: PlayerCommandType, on: boolean) => {
    setPending((prev) => {
      const next = new Set(prev);
      if (on) {
        next.add(type);
      } else {
        next.delete(type);
      }
      return next;
    });
  }, []);

  const assertAllowed = useCallback(() => {
    if (!enabled) {
      throw Object.assign(new Error("disabled"), { code: "aborted" });
    }
    if (commandsBlockedUntil !== null && Date.now() < commandsBlockedUntil) {
      const err: PlayerCommandError = {
        code: "rate_limited",
        userMessage:
          "Spotify está limitando las peticiones. Espera un momento e inténtalo.",
        retryable: true,
        httpStatus: 429,
        retryAfterSeconds: Math.ceil((commandsBlockedUntil - Date.now()) / 1000),
        command: "pause",
      };
      throw err;
    }
  }, [commandsBlockedUntil, enabled]);

  const reconcile = useCallback(
    async (alsoDevices: boolean) => {
      await sleep(RECONCILE_DELAY_MS);
      await playbackApi.refreshNow();
      if (alsoDevices) {
        await devicesApi.refreshNow();
      }
      await sleep(RECONCILE_SECOND_MS);
      await playbackApi.refreshNow();
      if (alsoDevices) {
        await devicesApi.refreshNow();
      }
    },
    [devicesApi, playbackApi],
  );

  const runCommand = useCallback(
    async (input: {
      type: PlayerCommandType;
      coalesceKey?: string;
      optimistic?: () => void;
      rollback?: () => void;
      execute: (signal: AbortSignal) => Promise<void>;
      afterSuccess?: () => Promise<void>;
    }) => {
      assertAllowed();
      const client = getSpotifyApiClient();
      if (!client) {
        return;
      }

      snapshotBeforeCommandRef.current = playbackApi.playback;
      setLastCommandType(input.type);
      setLastCommandStatus("pending");
      setLastCommandAt(Date.now());
      setLastError(null);

      const enqueueInput: {
        type: PlayerCommandType;
        coalesceKey?: string;
        execute: (signal: AbortSignal) => Promise<void>;
      } = {
        type: input.type,
        execute: async (signal) => {
          markPending(input.type, true);
          playbackApi.pausePolling();
          commandDevLog("info", "started", { type: input.type });
          try {
            input.optimistic?.();
            setOptimisticActive(Boolean(input.optimistic));
            await input.execute(signal);
            setLastSucceededAt(Date.now());
            setLastCommandStatus("success");
            setLastCommandHttpStatus(204);
            setLastError(null);
            commandDevLog("info", "succeeded", { type: input.type, status: 204 });
            await input.afterSuccess?.();
            try {
              await reconcile(input.type === "transfer");
              setLastError(null);
            } catch {
              // Reconcile/poll no invalida un comando ya aceptado por Spotify.
            }
          } catch (error) {
            const mapped = mapCommandError(error, input.type);
            if (mapped.code === "aborted") {
              return;
            }
            input.rollback?.();
            setLastError(mapped);
            setLastCommandStatus("error");
            setLastCommandHttpStatus(mapped.httpStatus);
            commandDevLog("warn", "failed", {
              type: input.type,
              status: mapped.httpStatus,
              errorCode: mapped.code,
              retryAfterSeconds: mapped.retryAfterSeconds,
            });
            if (mapped.code === "rate_limited") {
              const seconds = mapped.retryAfterSeconds ?? 30;
              setCommandsBlockedUntil(Date.now() + seconds * 1000);
            }
            if (mapped.code === "device_unavailable") {
              await devicesApi.refreshNow();
            }
            // Error ya registrado; no re-lanzar para evitar unhandled rejection en UI.
          } finally {
            markPending(input.type, false);
            setOptimisticActive(false);
            playbackApi.resumePolling();
          }
        },
      };
      if (input.coalesceKey) {
        enqueueInput.coalesceKey = input.coalesceKey;
      }
      await queueRef.current.enqueue(enqueueInput);
    },
    [assertAllowed, devicesApi, getSpotifyApiClient, markPending, playbackApi, reconcile],
  );

  const activeDeviceId = playbackApi.playback?.device?.id ?? undefined;

  const resume = useCallback(async () => {
    if (!playbackApi.playback) {
      setLastError({
        code: "no_active_device",
        userMessage: "Inicia una canción desde Spotify o transfiere una sesión activa.",
        retryable: false,
        httpStatus: null,
        retryAfterSeconds: null,
        command: "resume",
      });
      return;
    }
    if (!playbackApi.playback.capabilities.canResume) {
      setLastError({
        code: "action_disallowed",
        userMessage: "Spotify no permite esta acción en el contenido actual",
        retryable: false,
        httpStatus: null,
        retryAfterSeconds: null,
        command: "resume",
      });
      return;
    }
    await runCommand({
      type: "resume",
      optimistic: () => playbackApi.patchPlayback({ isPlaying: true }),
      rollback: () => {
        const snap = snapshotBeforeCommandRef.current;
        if (snap) {
          playbackApi.patchPlayback({ isPlaying: snap.isPlaying });
        }
      },
      execute: async (signal) => {
        const client = getSpotifyApiClient()!;
        await client.resume(withDevice(signal, activeDeviceId));
      },
    });
  }, [activeDeviceId, getSpotifyApiClient, playbackApi, runCommand]);

  const pause = useCallback(async () => {
    if (!playbackApi.playback?.capabilities.canPause) {
      setLastError({
        code: "action_disallowed",
        userMessage: "Spotify no permite esta acción en el contenido actual",
        retryable: false,
        httpStatus: null,
        retryAfterSeconds: null,
        command: "pause",
      });
      return;
    }
    await runCommand({
      type: "pause",
      optimistic: () => playbackApi.patchPlayback({ isPlaying: false }),
      rollback: () => {
        const snap = snapshotBeforeCommandRef.current;
        if (snap) {
          playbackApi.patchPlayback({ isPlaying: snap.isPlaying });
        }
      },
      execute: async (signal) => {
        await getSpotifyApiClient()!.pause(withDevice(signal, activeDeviceId));
      },
    });
  }, [activeDeviceId, getSpotifyApiClient, playbackApi, runCommand]);

  const next = useCallback(async () => {
    if (!playbackApi.playback?.capabilities.canSkipNext) {
      setLastError({
        code: "action_disallowed",
        userMessage: "Spotify no permite esta acción en el contenido actual",
        retryable: false,
        httpStatus: null,
        retryAfterSeconds: null,
        command: "next",
      });
      return;
    }
    const beforeId = playbackApi.playback.content?.id ?? null;
    await runCommand({
      type: "next",
      execute: async (signal) => {
        await getSpotifyApiClient()!.next(withDevice(signal, activeDeviceId));
        await sleep(SKIP_PENDING_TIMEOUT_MS / 3, signal);
      },
      afterSuccess: async () => {
        await playbackApi.refreshNow();
        const afterId = playbackApi.playback?.content?.id ?? null;
        if (afterId === beforeId) {
          // mismo item: no loop
        }
      },
    });
  }, [activeDeviceId, getSpotifyApiClient, playbackApi, runCommand]);

  const previous = useCallback(async () => {
    if (!playbackApi.playback?.capabilities.canSkipPrevious) {
      setLastError({
        code: "action_disallowed",
        userMessage: "Spotify no permite esta acción en el contenido actual",
        retryable: false,
        httpStatus: null,
        retryAfterSeconds: null,
        command: "previous",
      });
      return;
    }
    const beforeId = playbackApi.playback.content?.id ?? null;
    await runCommand({
      type: "previous",
      execute: async (signal) => {
        await getSpotifyApiClient()!.previous(withDevice(signal, activeDeviceId));
        await sleep(SKIP_PENDING_TIMEOUT_MS / 3, signal);
      },
      afterSuccess: async () => {
        await playbackApi.refreshNow();
        void beforeId;
      },
    });
  }, [activeDeviceId, getSpotifyApiClient, playbackApi, runCommand]);

  const beginSeekDrag = useCallback(
    (valueMs: number) => {
      const duration = playbackApi.playback?.content?.durationMs ?? 0;
      const clamped = clampProgress(valueMs, duration);
      setSeekInteraction({ kind: "dragging", valueMs: clamped });
      playbackApi.setProgressOverride(clamped);
    },
    [playbackApi],
  );

  const updateSeekDrag = useCallback(
    (valueMs: number) => {
      const duration = playbackApi.playback?.content?.durationMs ?? 0;
      const clamped = clampProgress(valueMs, duration);
      setSeekInteraction({ kind: "dragging", valueMs: clamped });
      playbackApi.setProgressOverride(clamped);
    },
    [playbackApi],
  );

  const cancelSeek = useCallback(() => {
    setSeekInteraction({ kind: "idle" });
    playbackApi.setProgressOverride(null);
  }, [playbackApi]);

  const commitSeek = useCallback(
    async (valueMs: number) => {
      if (!playbackApi.playback?.capabilities.canSeek) {
        cancelSeek();
        return;
      }
      const duration = playbackApi.playback.content?.durationMs ?? 0;
      if (duration <= 0) {
        cancelSeek();
        return;
      }
      const clamped = clampProgress(valueMs, duration);
      setSeekInteraction({ kind: "submitting", valueMs: clamped });
      playbackApi.setProgressOverride(clamped);
      try {
        await runCommand({
          type: "seek",
          coalesceKey: "seek",
          optimistic: () => {
            playbackApi.patchPlayback({ progressMs: clamped });
            playbackApi.setProgressOverride(clamped);
          },
          rollback: () => {
            const snap = snapshotBeforeCommandRef.current;
            playbackApi.setProgressOverride(null);
            if (snap) {
              playbackApi.patchPlayback({ progressMs: snap.progressMs });
            }
          },
          execute: async (signal) => {
            await getSpotifyApiClient()!.seek(
              clamped,
              withDevice(signal, activeDeviceId),
            );
          },
        });
      } finally {
        setSeekInteraction({ kind: "idle" });
        playbackApi.setProgressOverride(null);
      }
    },
    [activeDeviceId, cancelSeek, getSpotifyApiClient, playbackApi, runCommand],
  );

  const seek = useCallback(
    async (positionMs: number) => {
      await commitSeek(positionMs);
    },
    [commitSeek],
  );

  const previousOrRestart = useCallback(async () => {
    const playback = playbackApi.playback;
    if (!playback) {
      return;
    }
    const canSeek = playback.capabilities.canSeek;
    const canSkip = playback.capabilities.canSkipPrevious;
    const progress =
      seekInteraction.kind === "dragging" || seekInteraction.kind === "submitting"
        ? seekInteraction.valueMs
        : (playbackApi.displayProgressMs ?? playback.progressMs ?? 0);
    const itemKey = playback.content?.id ?? playback.content?.uri ?? null;
    const seekingRestart = pending.has("seek") || seekInteraction.kind === "submitting";

    const intent = resolvePreviousIntent({
      progressMs: progress,
      canSeek,
      canSkipPrevious: canSkip,
      hasContent: Boolean(playback.content),
      seekInFlight: seekingRestart,
    });

    if (intent === "none") {
      setLastError({
        code: "action_disallowed",
        userMessage: "Spotify no permite esta acción en el contenido actual",
        retryable: false,
        httpStatus: null,
        retryAfterSeconds: null,
        command: "previous",
      });
      return;
    }

    if (intent === "queue-previous") {
      pendingPreviousAfterRestartRef.current = true;
      restartItemKeyRef.current = itemKey;
      return;
    }

    if (intent === "seek-zero") {
      restartItemKeyRef.current = itemKey;
      await commitSeek(0);
      if (
        pendingPreviousAfterRestartRef.current &&
        restartItemKeyRef.current === itemKey &&
        canSkip
      ) {
        pendingPreviousAfterRestartRef.current = false;
        restartItemKeyRef.current = null;
        await previous();
      }
      return;
    }

    pendingPreviousAfterRestartRef.current = false;
    restartItemKeyRef.current = null;
    await previous();
  }, [
    commitSeek,
    pending,
    playbackApi.displayProgressMs,
    playbackApi.playback,
    previous,
    seekInteraction,
  ]);

  const beginVolumeEdit = useCallback((value: number) => {
    setVolumeInteraction({ kind: "editing", draft: clampVolume(value) });
  }, []);

  const updateVolumeDraft = useCallback((value: number) => {
    setVolumeInteraction({ kind: "editing", draft: clampVolume(value) });
  }, []);

  const commitVolume = useCallback(
    async (value: number) => {
      const device = playbackApi.playback?.device;
      if (!device?.supportsVolume || device.volumePercent === null) {
        setLastError({
          code: "action_disallowed",
          userMessage: "Este dispositivo no permite cambiar volumen",
          retryable: false,
          httpStatus: null,
          retryAfterSeconds: null,
          command: "volume",
        });
        return;
      }
      const draft = Math.floor(clampVolume(value));
      setVolumeInteraction({ kind: "editing", draft });
      const gen = ++volumeGenRef.current;
      await sleep(VOLUME_DEBOUNCE_MS);
      if (gen !== volumeGenRef.current) {
        return;
      }
      setVolumeInteraction({ kind: "submitting", draft });
      const previous =
        snapshotBeforeCommandRef.current?.device?.volumePercent ??
        playbackApi.playback?.device?.volumePercent ??
        null;
      try {
        await runCommand({
          type: "volume",
          coalesceKey: "volume",
          optimistic: () => {
            const current = playbackApi.playback;
            if (!current?.device) {
              return;
            }
            playbackApi.patchPlayback({
              device: { ...current.device, volumePercent: draft },
            });
          },
          rollback: () => {
            const current = playbackApi.playback;
            if (!current?.device) {
              return;
            }
            playbackApi.patchPlayback({
              device: { ...current.device, volumePercent: previous },
            });
          },
          execute: async (signal) => {
            await getSpotifyApiClient()!.setVolume(
              draft,
              withDevice(signal, activeDeviceId),
            );
          },
        });
        setVolumeInteraction({ kind: "idle", confirmed: draft });
      } catch {
        setVolumeInteraction({ kind: "idle", confirmed: previous });
      }
    },
    [activeDeviceId, getSpotifyApiClient, playbackApi, runCommand],
  );

  const setVolume = useCallback(
    async (volumePercent: number) => {
      await commitVolume(volumePercent);
    },
    [commitVolume],
  );

  const toggleShuffle = useCallback(async () => {
    const playback = playbackApi.playback;
    if (!playback?.capabilities.canToggleShuffle) {
      setLastError({
        code: "action_disallowed",
        userMessage: "Spotify no permite esta acción en el contenido actual",
        retryable: false,
        httpStatus: null,
        retryAfterSeconds: null,
        command: "shuffle",
      });
      return;
    }
    if (pending.has("shuffle")) {
      return;
    }
    const nextValue = !playback.shuffle;
    await runCommand({
      type: "shuffle",
      optimistic: () => playbackApi.patchPlayback({ shuffle: nextValue }),
      rollback: () => playbackApi.patchPlayback({ shuffle: playback.shuffle }),
      execute: async (signal) => {
        await getSpotifyApiClient()!.setShuffle(
          nextValue,
          withDevice(signal, activeDeviceId),
        );
      },
    });
  }, [activeDeviceId, getSpotifyApiClient, pending, playbackApi, runCommand]);

  const cycleRepeat = useCallback(async () => {
    const playback = playbackApi.playback;
    if (!playback) {
      return;
    }
    const next = nextRepeatState(
      playback.repeat,
      playback.capabilities.canRepeatContext,
      playback.capabilities.canRepeatTrack,
    );
    if (next === null) {
      setLastError({
        code: "action_disallowed",
        userMessage: "Spotify no permite esta acción en el contenido actual",
        retryable: false,
        httpStatus: null,
        retryAfterSeconds: null,
        command: "repeat",
      });
      return;
    }
    if (pending.has("repeat")) {
      return;
    }
    const previous = playback.repeat;
    await runCommand({
      type: "repeat",
      optimistic: () => playbackApi.patchPlayback({ repeat: next }),
      rollback: () => playbackApi.patchPlayback({ repeat: previous }),
      execute: async (signal) => {
        await getSpotifyApiClient()!.setRepeat(next, withDevice(signal, activeDeviceId));
      },
    });
  }, [activeDeviceId, getSpotifyApiClient, pending, playbackApi, runCommand]);

  const transferTo = useCallback(
    async (deviceId: string) => {
      if (!deviceId) {
        return;
      }
      const target = devicesApi.devices.find((d) => d.id === deviceId);
      if (!target || target.isRestricted || target.isActive) {
        return;
      }
      if (playbackApi.playback && !playbackApi.playback.capabilities.canTransfer) {
        setLastError({
          code: "action_disallowed",
          userMessage: "Spotify no permite esta acción en el contenido actual",
          retryable: false,
          httpStatus: null,
          retryAfterSeconds: null,
          command: "transfer",
        });
        return;
      }
      setTransferringDeviceId(deviceId);
      try {
        await runCommand({
          type: "transfer",
          execute: async (signal) => {
            await getSpotifyApiClient()!.transferPlayback(deviceId, { signal });
          },
          afterSuccess: async () => {
            await devicesApi.refreshNow();
            await playbackApi.refreshNow();
            devicesApi.setPopoverOpen(false);
          },
        });
      } catch {
        // popover permanece abierto
      } finally {
        setTransferringDeviceId(null);
      }
    },
    [devicesApi, getSpotifyApiClient, playbackApi, runCommand],
  );

  const clearCommandError = useCallback(() => setLastError(null), []);

  const getDiagnostics = useCallback((): SafeCommandDiagnostics => {
    const device = playbackApi.playback?.device ?? null;
    return {
      lastCommandType,
      lastCommandStatus,
      lastCommandAt:
        lastCommandAt === null ? null : new Date(lastCommandAt).toISOString(),
      lastCommandHttpStatus,
      lastCommandErrorCode: lastError?.code ?? null,
      commandQueueLength: queueRef.current.length,
      commandPendingTypes: Array.from(pending),
      commandsBlockedUntil:
        commandsBlockedUntil === null
          ? null
          : new Date(commandsBlockedUntil).toISOString(),
      optimisticStateActive: optimisticActive,
      seekInteractionState: seekInteraction.kind,
      volumeInteractionState: volumeInteraction.kind,
      activeDeviceSupportsVolume: device ? device.supportsVolume : null,
      activeDeviceRestricted: device ? device.isRestricted : null,
    };
  }, [
    commandsBlockedUntil,
    lastCommandAt,
    lastCommandHttpStatus,
    lastCommandStatus,
    lastCommandType,
    lastError,
    optimisticActive,
    pending,
    playbackApi.playback?.device,
    seekInteraction.kind,
    volumeInteraction.kind,
  ]);

  const commandState: CommandState = useMemo(
    () => ({
      pending,
      lastSucceededAt,
      lastError,
    }),
    [pending, lastSucceededAt, lastError],
  );

  const value = useMemo<PlayerCommandsContextValue>(
    () => ({
      commandState,
      seekInteraction,
      volumeInteraction,
      transferringDeviceId,
      commandsBlockedUntil,
      resume,
      pause,
      next,
      previous,
      previousOrRestart,
      seek,
      beginSeekDrag,
      updateSeekDrag,
      commitSeek,
      cancelSeek,
      setVolume,
      beginVolumeEdit,
      updateVolumeDraft,
      commitVolume,
      toggleShuffle,
      cycleRepeat,
      transferTo,
      clearCommandError,
      getDiagnostics,
    }),
    [
      beginSeekDrag,
      beginVolumeEdit,
      cancelSeek,
      clearCommandError,
      commandState,
      commandsBlockedUntil,
      commitSeek,
      commitVolume,
      cycleRepeat,
      getDiagnostics,
      next,
      pause,
      previous,
      previousOrRestart,
      resume,
      seek,
      seekInteraction,
      setVolume,
      toggleShuffle,
      transferTo,
      transferringDeviceId,
      updateSeekDrag,
      updateVolumeDraft,
      volumeInteraction,
    ],
  );

  return (
    <PlayerCommandsContext.Provider value={value}>
      {children}
    </PlayerCommandsContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePlayerCommands(): PlayerCommandsContextValue {
  const ctx = useContext(PlayerCommandsContext);
  if (!ctx) {
    throw new Error("usePlayerCommands debe usarse dentro de PlayerCommandsProvider");
  }
  return ctx;
}
