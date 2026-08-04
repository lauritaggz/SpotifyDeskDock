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
import type {
  PlaybackError,
  PlaybackState,
  PlaybackStatus,
  SafePlaybackDiagnostics,
} from "@/playback/playback.types";
import { mapToPlaybackError, playbackDevLog } from "@/playback/playbackErrors";
import { AdaptivePoller, nextPlaybackIntervalMs } from "@/playback/playbackPolling";
import { ProgressClock } from "@/playback/progressClock";
import { SpotifyApiError } from "@/spotify/spotifyApi.types";
import { maskId } from "@/spotify/spotifyHelpers";

export interface PlaybackContextValue {
  status: PlaybackStatus;
  playback: PlaybackState | null;
  displayProgressMs: number | null;
  lastSuccessfulAt: number | null;
  error: PlaybackError | null;
  online: boolean;
  refreshNow: () => Promise<void>;
  pausePolling: () => void;
  resumePolling: () => void;
  /** Parche optimista local; Spotify prevalece en el próximo refresh. */
  patchPlayback: (patch: Partial<PlaybackState>) => void;
  setProgressOverride: (ms: number | null) => void;
  getDiagnostics: () => SafePlaybackDiagnostics;
}

const PlaybackContext = createContext<PlaybackContextValue | null>(null);

export interface PlaybackProviderProps {
  children: ReactNode;
}

export function PlaybackProvider({ children }: PlaybackProviderProps) {
  const { dataMode, isAuthenticated, getSpotifyApiClient } = useAuth();
  const enabled = dataMode === "spotify" && isAuthenticated;

  const [status, setStatus] = useState<PlaybackStatus>("idle");
  const [playback, setPlayback] = useState<PlaybackState | null>(null);
  const [displayProgressMs, setDisplayProgressMs] = useState<number | null>(null);
  const [lastSuccessfulAt, setLastSuccessfulAt] = useState<number | null>(null);
  const [error, setError] = useState<PlaybackError | null>(null);
  const [pollIntervalMs, setPollIntervalMs] = useState<number | null>(null);
  const [rateLimitUntil, setRateLimitUntil] = useState<number | null>(null);
  const [requestAttempted, setRequestAttempted] = useState(false);
  const [lastHttpStatus, setLastHttpStatus] = useState<number | null>(null);
  const [visible, setVisible] = useState(
    typeof document !== "undefined" ? document.visibilityState === "visible" : true,
  );
  const [online, setOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );

  const clockRef = useRef(new ProgressClock());
  const rateLimitUntilRef = useRef<number | null>(null);
  const networkFailuresRef = useRef(0);
  const pollerRef = useRef<AdaptivePoller | null>(null);
  const playbackRef = useRef<PlaybackState | null>(null);
  const statusRef = useRef<PlaybackStatus>("idle");
  const progressOverrideRef = useRef<number | null>(null);
  const pollingPausedRef = useRef(false);

  useEffect(() => {
    rateLimitUntilRef.current = rateLimitUntil;
  }, [rateLimitUntil]);
  useEffect(() => {
    playbackRef.current = playback;
  }, [playback]);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const syncDisplayProgress = useCallback(() => {
    if (progressOverrideRef.current !== null) {
      setDisplayProgressMs(progressOverrideRef.current);
      return;
    }
    const clock = clockRef.current;
    const snap = clock.getSnapshot();
    if (!snap.itemKey) {
      setDisplayProgressMs(null);
      return;
    }
    setDisplayProgressMs(clock.getDisplayProgress());
  }, []);

  const patchPlayback = useCallback((patch: Partial<PlaybackState>) => {
    setPlayback((prev) => {
      if (!prev) {
        return prev;
      }
      const next = { ...prev, ...patch };
      playbackRef.current = next;
      if (patch.isPlaying !== undefined || patch.progressMs !== undefined) {
        const itemKey = next.content?.id ?? next.content?.uri ?? "unknown";
        clockRef.current.reconcile({
          itemKey,
          progressMs: next.progressMs,
          durationMs: next.content?.durationMs ?? 0,
          isPlaying: next.isPlaying,
          visible: document.visibilityState === "visible",
        });
      }
      return next;
    });
  }, []);

  const setProgressOverride = useCallback(
    (ms: number | null) => {
      progressOverrideRef.current = ms;
      if (ms !== null) {
        setDisplayProgressMs(ms);
        clockRef.current.setPlaying(false);
      } else {
        syncDisplayProgress();
      }
    },
    [syncDisplayProgress],
  );

  const pausePolling = useCallback(() => {
    pollingPausedRef.current = true;
    pollerRef.current?.stop();
  }, []);

  const resumePolling = useCallback(() => {
    pollingPausedRef.current = false;
    if (enabled && document.visibilityState === "visible") {
      pollerRef.current?.start(true);
    }
  }, [enabled]);

  const applyPlayback = useCallback(
    (next: PlaybackState | null, kind: "active" | "none") => {
      progressOverrideRef.current = null;
      setError(null);
      if (kind === "none" || !next) {
        setPlayback(null);
        clockRef.current.reconcile({
          itemKey: null,
          progressMs: 0,
          durationMs: 0,
          isPlaying: false,
          visible,
        });
        setDisplayProgressMs(null);
        setStatus("none");
        return;
      }

      const itemKey = next.content?.id ?? next.content?.uri ?? "unknown";
      clockRef.current.reconcile({
        itemKey,
        progressMs: next.progressMs,
        durationMs: next.content?.durationMs ?? 0,
        isPlaying: next.isPlaying,
        visible,
      });
      setPlayback(next);
      setDisplayProgressMs(clockRef.current.getDisplayProgress());
      setStatus("ready");
    },
    [visible],
  );

  const fetchOnce = useCallback(
    async (signal: AbortSignal): Promise<number> => {
      if (!enabled) {
        return 60_000;
      }
      if (pollingPausedRef.current) {
        return 60_000;
      }
      if (document.visibilityState !== "visible") {
        return 60_000;
      }

      const until = rateLimitUntilRef.current;
      if (until !== null && Date.now() < until) {
        setStatus("rate-limited");
        return Math.max(1_000, until - Date.now());
      }

      const client = getSpotifyApiClient();
      if (!client) {
        return 20_000;
      }

      setRequestAttempted(true);
      if (statusRef.current === "idle" || statusRef.current === "error") {
        setStatus("loading");
      }
      playbackDevLog("info", "playback", "request started");

      try {
        const result = await client.getPlaybackState({ signal });
        networkFailuresRef.current = 0;
        setError(null);
        setRateLimitUntil(null);
        setLastHttpStatus(result.kind === "none" ? 204 : 200);
        setLastSuccessfulAt(Date.now());

        if (result.kind === "none") {
          applyPlayback(null, "none");
          playbackDevLog("info", "playback", "request succeeded", {
            status: 204,
            itemType: "none",
            isPlaying: false,
          });
          const delay = nextPlaybackIntervalMs({
            kind: "none",
            networkFailureCount: 0,
          });
          setPollIntervalMs(delay);
          return delay;
        }

        applyPlayback(result.playback, "active");
        playbackDevLog("info", "playback", "request succeeded", {
          status: 200,
          itemType: result.playback.content?.type ?? "none",
          isPlaying: result.playback.isPlaying,
          device: maskId(result.playback.device?.id),
        });

        const delay = nextPlaybackIntervalMs({
          kind: result.playback.isPlaying ? "playing" : "paused",
          networkFailureCount: 0,
        });
        setPollIntervalMs(delay);
        return delay;
      } catch (err) {
        const mapped = mapToPlaybackError(err);
        if (mapped.code === "aborted") {
          return 5_000;
        }

        if (mapped.code === "invalid_response" && playbackRef.current) {
          setLastHttpStatus(mapped.httpStatus);
          setStatus("stale");
          const delay = nextPlaybackIntervalMs({
            kind: "paused",
            networkFailureCount: 0,
          });
          setPollIntervalMs(delay);
          return delay;
        }

        setLastHttpStatus(mapped.httpStatus);
        setError(mapped);

        const httpStatus =
          err instanceof SpotifyApiError ? err.status : mapped.httpStatus;

        playbackDevLog("warn", "playback", "request failed", {
          status: httpStatus,
          errorCode: mapped.code,
          retryAfterSeconds: mapped.retryAfterSeconds,
        });

        if (mapped.code === "rate_limited") {
          const seconds = mapped.retryAfterSeconds ?? 30;
          const untilMs = Date.now() + seconds * 1000;
          setRateLimitUntil(untilMs);
          setStatus("rate-limited");
          setPollIntervalMs(seconds * 1000);
          return seconds * 1000;
        }

        if (playbackRef.current) {
          setStatus("stale");
        } else {
          setStatus("error");
        }

        if (mapped.code === "network_error" || mapped.code === "spotify_unavailable") {
          networkFailuresRef.current += 1;
          const delay = nextPlaybackIntervalMs({
            kind: "network",
            networkFailureCount: networkFailuresRef.current - 1,
          });
          setPollIntervalMs(delay);
          return delay;
        }

        const delay = nextPlaybackIntervalMs({
          kind: "paused",
          networkFailureCount: 0,
        });
        setPollIntervalMs(delay);
        return delay;
      }
    },
    [applyPlayback, enabled, getSpotifyApiClient],
  );

  const refreshNow = useCallback(async () => {
    if (!enabled) {
      return;
    }
    const controller = new AbortController();
    await fetchOnce(controller.signal);
  }, [enabled, fetchOnce]);

  // Polling lifecycle
  useEffect(() => {
    pollerRef.current?.dispose();
    pollerRef.current = null;

    if (!enabled) {
      setStatus("idle");
      setPlayback(null);
      setDisplayProgressMs(null);
      setError(null);
      setPollIntervalMs(null);
      return;
    }

    const poller = new AdaptivePoller(fetchOnce);
    pollerRef.current = poller;
    if (document.visibilityState === "visible") {
      poller.start(true);
    }

    return () => {
      poller.dispose();
      pollerRef.current = null;
    };
  }, [enabled, fetchOnce]);

  // Visibility
  useEffect(() => {
    const onVisibility = () => {
      const isVisible = document.visibilityState === "visible";
      setVisible(isVisible);
      clockRef.current.setVisible(isVisible);
      syncDisplayProgress();
      if (!enabled) {
        return;
      }
      if (!isVisible) {
        pollerRef.current?.stop();
        return;
      }
      pollerRef.current?.start(true);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [enabled, syncDisplayProgress]);

  // Online / offline
  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      if (enabled && document.visibilityState === "visible") {
        pollerRef.current?.start(true);
      }
    };
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [enabled]);

  // Local progress tick (250–500 ms)
  useEffect(() => {
    if (!enabled || !playback?.isPlaying || !visible) {
      return;
    }
    const id = window.setInterval(() => {
      syncDisplayProgress();
    }, 400);
    return () => window.clearInterval(id);
  }, [enabled, playback?.isPlaying, visible, syncDisplayProgress]);

  const getDiagnostics = useCallback((): SafePlaybackDiagnostics => {
    return {
      playbackStatus: status,
      playbackRequestAttempted: requestAttempted,
      playbackLastSuccessAt:
        lastSuccessfulAt === null ? null : new Date(lastSuccessfulAt).toISOString(),
      playbackLastErrorCode: error?.code ?? null,
      playbackLastHttpStatus: lastHttpStatus,
      playbackPollIntervalMs: pollIntervalMs,
      playbackRateLimitUntil:
        rateLimitUntil === null ? null : new Date(rateLimitUntil).toISOString(),
      pageVisibility: visible ? "visible" : "hidden",
      online,
      activeItemType: playback?.content?.type ?? (status === "none" ? "none" : null),
      activeDeviceType: playback?.device?.type ?? null,
    };
  }, [
    status,
    requestAttempted,
    lastSuccessfulAt,
    error,
    lastHttpStatus,
    pollIntervalMs,
    rateLimitUntil,
    visible,
    online,
    playback,
  ]);

  const value = useMemo<PlaybackContextValue>(
    () => ({
      status,
      playback,
      displayProgressMs,
      lastSuccessfulAt,
      error,
      online,
      refreshNow,
      pausePolling,
      resumePolling,
      patchPlayback,
      setProgressOverride,
      getDiagnostics,
    }),
    [
      status,
      playback,
      displayProgressMs,
      lastSuccessfulAt,
      error,
      online,
      refreshNow,
      pausePolling,
      resumePolling,
      patchPlayback,
      setProgressOverride,
      getDiagnostics,
    ],
  );

  return <PlaybackContext.Provider value={value}>{children}</PlaybackContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePlayback(): PlaybackContextValue {
  const ctx = useContext(PlaybackContext);
  if (!ctx) {
    throw new Error("usePlayback debe usarse dentro de PlaybackProvider");
  }
  return ctx;
}
