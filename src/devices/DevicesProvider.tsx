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
  DevicesError,
  DevicesStatus,
  SafeDevicesDiagnostics,
  SpotifyDevice,
} from "@/devices/devices.types";
import { createDevicesPoller } from "@/devices/devicesPolling";
import { mapToPlaybackError, playbackDevLog } from "@/playback/playbackErrors";
import { nextDevicesIntervalMs } from "@/playback/playbackPolling";
import { SpotifyApiError } from "@/spotify/spotifyApi.types";

export interface DevicesContextValue {
  status: DevicesStatus;
  devices: SpotifyDevice[];
  lastSuccessfulAt: number | null;
  error: DevicesError | null;
  popoverOpen: boolean;
  setPopoverOpen: (open: boolean) => void;
  refreshNow: () => Promise<void>;
  getDiagnostics: () => SafeDevicesDiagnostics;
}

const DevicesContext = createContext<DevicesContextValue | null>(null);

export interface DevicesProviderProps {
  children: ReactNode;
}

export function DevicesProvider({ children }: DevicesProviderProps) {
  const { dataMode, isAuthenticated, getSpotifyApiClient } = useAuth();
  const enabled = dataMode === "spotify" && isAuthenticated;

  const [status, setStatus] = useState<DevicesStatus>("idle");
  const [devices, setDevices] = useState<SpotifyDevice[]>([]);
  const [lastSuccessfulAt, setLastSuccessfulAt] = useState<number | null>(null);
  const [error, setError] = useState<DevicesError | null>(null);
  const [pollIntervalMs, setPollIntervalMs] = useState<number | null>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [rateLimitUntil, setRateLimitUntil] = useState<number | null>(null);

  const rateLimitUntilRef = useRef<number | null>(null);
  const pollerRef = useRef<ReturnType<typeof createDevicesPoller> | null>(null);
  const popoverOpenRef = useRef(false);
  const devicesRef = useRef<SpotifyDevice[]>([]);
  const statusRef = useRef<DevicesStatus>("idle");

  useEffect(() => {
    rateLimitUntilRef.current = rateLimitUntil;
  }, [rateLimitUntil]);
  useEffect(() => {
    popoverOpenRef.current = popoverOpen;
  }, [popoverOpen]);
  useEffect(() => {
    devicesRef.current = devices;
  }, [devices]);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const fetchOnce = useCallback(
    async (signal: AbortSignal): Promise<number> => {
      if (!enabled) {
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
        return 30_000;
      }

      if (statusRef.current === "idle" || statusRef.current === "error") {
        setStatus("loading");
      }
      playbackDevLog("info", "devices", "request started");

      try {
        const next = await client.getAvailableDevices({ signal });
        setDevices(next);
        setError(null);
        setRateLimitUntil(null);
        setLastSuccessfulAt(Date.now());
        setStatus(next.length === 0 ? "empty" : "ready");
        playbackDevLog("info", "devices", "request succeeded", {
          count: next.length,
        });

        const delay = nextDevicesIntervalMs({
          empty: next.length === 0,
          popoverOpen: popoverOpenRef.current,
        });
        const resolved = delay === 0 ? 5_000 : delay;
        setPollIntervalMs(resolved);
        return resolved;
      } catch (err) {
        const mapped = mapToPlaybackError(err);
        if (mapped.code === "aborted") {
          return 5_000;
        }
        setError(mapped);
        playbackDevLog("warn", "devices", "request failed", {
          status: err instanceof SpotifyApiError ? err.status : mapped.httpStatus,
          errorCode: mapped.code,
          retryAfterSeconds: mapped.retryAfterSeconds,
        });

        if (mapped.code === "rate_limited") {
          const seconds = mapped.retryAfterSeconds ?? 30;
          setRateLimitUntil(Date.now() + seconds * 1000);
          setStatus("rate-limited");
          setPollIntervalMs(seconds * 1000);
          return seconds * 1000;
        }

        if (devicesRef.current.length === 0) {
          setStatus("error");
        }
        const delay = nextDevicesIntervalMs({
          empty: true,
          popoverOpen: false,
        });
        setPollIntervalMs(delay);
        return delay;
      }
    },
    [enabled, getSpotifyApiClient],
  );

  const refreshNow = useCallback(async () => {
    if (!enabled) {
      return;
    }
    const controller = new AbortController();
    await fetchOnce(controller.signal);
  }, [enabled, fetchOnce]);

  useEffect(() => {
    pollerRef.current?.dispose();
    pollerRef.current = null;
    if (!enabled) {
      setStatus("idle");
      setDevices([]);
      setError(null);
      setPollIntervalMs(null);
      return;
    }
    const poller = createDevicesPoller(fetchOnce);
    pollerRef.current = poller;
    if (document.visibilityState === "visible") {
      poller.start(true);
    }
    return () => {
      poller.dispose();
      pollerRef.current = null;
    };
  }, [enabled, fetchOnce]);

  useEffect(() => {
    if (!enabled || !popoverOpen) {
      return;
    }
    void refreshNow();
  }, [enabled, popoverOpen, refreshNow]);

  useEffect(() => {
    const onVisibility = () => {
      if (!enabled) {
        return;
      }
      if (document.visibilityState !== "visible") {
        pollerRef.current?.stop();
        return;
      }
      pollerRef.current?.start(true);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [enabled]);

  const getDiagnostics = useCallback((): SafeDevicesDiagnostics => {
    return {
      devicesStatus: status,
      devicesCount: devices.length,
      devicesLastSuccessAt:
        lastSuccessfulAt === null ? null : new Date(lastSuccessfulAt).toISOString(),
      devicesLastErrorCode: error?.code ?? null,
      devicesPollIntervalMs: pollIntervalMs,
    };
  }, [status, devices.length, lastSuccessfulAt, error, pollIntervalMs]);

  const value = useMemo<DevicesContextValue>(
    () => ({
      status,
      devices,
      lastSuccessfulAt,
      error,
      popoverOpen,
      setPopoverOpen,
      refreshNow,
      getDiagnostics,
    }),
    [status, devices, lastSuccessfulAt, error, popoverOpen, refreshNow, getDiagnostics],
  );

  return <DevicesContext.Provider value={value}>{children}</DevicesContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useDevices(): DevicesContextValue {
  const ctx = useContext(DevicesContext);
  if (!ctx) {
    throw new Error("useDevices debe usarse dentro de DevicesProvider");
  }
  return ctx;
}
