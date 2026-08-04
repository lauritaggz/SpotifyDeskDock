import { useCallback, useEffect, useState } from "react";

import { loadAppConfig } from "@/config/env";
import { nextRepeatMode } from "@/player/playbackUtils";
import type { DockUiStatus, PlayerDockViewModel } from "@/player/player.types";
import {
  createPlayingState,
  LIKED_SONGS_SHORTCUT,
  MOCK_PLAYLISTS,
} from "@/spotify/mock/fixtures";
import {
  getActiveMockScenario,
  setActiveMockScenario,
  setLocalDevices,
  setLocalPlayback,
} from "@/spotify/mock/mockSpotifyClient";
import type { MockScenario } from "@/spotify/mock/scenarios";
import { getSpotifyClient } from "@/spotify/spotifyClient";
import { isSpotifyClientError } from "@/spotify/spotifyErrors";
import type { PlaybackState, QuickPlaylist, SpotifyDevice } from "@/spotify/types";

function deriveStatus(
  scenario: MockScenario,
  playback: PlaybackState | null,
  devices: SpotifyDevice[],
  errorMessage: string | null,
): DockUiStatus {
  if (scenario === "loading") {
    return "loading";
  }
  if (scenario === "unauthenticated") {
    return "unauthenticated";
  }
  if (scenario === "error" || errorMessage) {
    return "error";
  }
  if (devices.length === 0 || scenario === "no-device") {
    return "no-device";
  }
  if (playback?.device?.isRestricted) {
    return "restricted";
  }
  if (!playback || !playback.item) {
    return "empty";
  }
  return "ready";
}

export function usePlayerDockState() {
  const config = loadAppConfig();
  const [scenario, setScenario] = useState<MockScenario>(getActiveMockScenario);
  const [playback, setPlayback] = useState<PlaybackState | null>(null);
  const [devices, setDevices] = useState<SpotifyDevice[]>([]);
  const [playlists, setPlaylists] = useState<QuickPlaylist[]>([]);
  const [selectedShortcutId, setSelectedShortcutId] = useState<string | null>(
    "pl-night-trip",
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== "undefined" ? !navigator.onLine : false,
  );

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    const client = getSpotifyClient();

    try {
      const [nextPlayback, nextDevices, nextPlaylists] = await Promise.all([
        client.getCurrentPlayback(),
        client.getAvailableDevices(),
        client.getQuickPlaylists(),
      ]);
      setPlayback(nextPlayback);
      setDevices(nextDevices);
      setPlaylists(nextPlaylists);
      setScenario(getActiveMockScenario());
    } catch (error) {
      if (isSpotifyClientError(error)) {
        setErrorMessage(error.message);
        if (error.code === "UNAUTHORIZED") {
          setPlayback(null);
          setDevices([]);
        }
      } else {
        setErrorMessage("No se pudo cargar el estado del dock.");
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const updatePlayback = useCallback(
    (updater: (prev: PlaybackState | null) => PlaybackState | null) => {
      setPlayback((prev) => {
        const next = updater(prev);
        setLocalPlayback(next);
        return next;
      });
    },
    [],
  );

  const togglePlay = useCallback(() => {
    updatePlayback((prev) => {
      if (!prev) {
        return createPlayingState();
      }
      return { ...prev, isPlaying: !prev.isPlaying, timestamp: Date.now() };
    });
  }, [updatePlayback]);

  const skipNext = useCallback(() => {
    updatePlayback((prev) => {
      if (!prev?.item) {
        return prev;
      }
      return {
        ...prev,
        progressMs: 0,
        item: {
          ...prev.item,
          title: prev.item.title ? `${prev.item.title}` : "Siguiente pista",
        },
        timestamp: Date.now(),
      };
    });
  }, [updatePlayback]);

  const skipPrevious = useCallback(() => {
    updatePlayback((prev) => {
      if (!prev?.item) {
        return prev;
      }
      const progress = prev.progressMs ?? 0;
      if (progress > 3000) {
        return {
          ...prev,
          progressMs: 0,
          timestamp: Date.now(),
        };
      }
      // Demo: reinicio a 0 si ya estaba al inicio (no hay catálogo de pistas).
      return {
        ...prev,
        progressMs: 0,
        timestamp: Date.now(),
      };
    });
  }, [updatePlayback]);

  const seek = useCallback(
    (progressMs: number) => {
      updatePlayback((prev) => {
        if (!prev) {
          return prev;
        }
        return { ...prev, progressMs, timestamp: Date.now() };
      });
    },
    [updatePlayback],
  );

  const setVolume = useCallback(
    (volumePercent: number) => {
      setDevices((prev) => {
        const next = prev.map((device) =>
          device.isActive && device.supportsVolume
            ? { ...device, volumePercent }
            : device,
        );
        setLocalDevices(next);
        return next;
      });
      updatePlayback((prev) => {
        if (!prev?.device || !prev.device.supportsVolume) {
          return prev;
        }
        return {
          ...prev,
          device: { ...prev.device, volumePercent },
          timestamp: Date.now(),
        };
      });
    },
    [updatePlayback],
  );

  const toggleShuffle = useCallback(() => {
    updatePlayback((prev) => {
      if (!prev) {
        return prev;
      }
      return { ...prev, shuffle: !prev.shuffle, timestamp: Date.now() };
    });
  }, [updatePlayback]);

  const cycleRepeat = useCallback(() => {
    updatePlayback((prev) => {
      if (!prev) {
        return prev;
      }
      return { ...prev, repeat: nextRepeatMode(prev.repeat), timestamp: Date.now() };
    });
  }, [updatePlayback]);

  const selectDevice = useCallback(
    (deviceId: string | null) => {
      setDevices((prev) => {
        const next = prev.map((device) => ({
          ...device,
          isActive: device.id !== null && device.id === deviceId,
        }));
        setLocalDevices(next);
        const active = next.find((d) => d.isActive) ?? null;
        updatePlayback((playbackPrev) => {
          if (!playbackPrev) {
            return playbackPrev;
          }
          return { ...playbackPrev, device: active, timestamp: Date.now() };
        });
        return next;
      });
    },
    [updatePlayback],
  );

  const selectPlaylist = useCallback(
    (playlistId: string) => {
      setSelectedShortcutId(playlistId);
      const playlist =
        playlists.find((p) => p.id === playlistId) ??
        MOCK_PLAYLISTS.find((p) => p.id === playlistId);
      updatePlayback((prev) => {
        const base = prev ?? createPlayingState();
        if (!playlist) {
          return base;
        }
        return {
          ...base,
          isPlaying: true,
          progressMs: 0,
          context: {
            type: "playlist",
            uri: playlist.uri,
            name: playlist.name,
          },
          item: {
            id: `track-from-${playlistId}`,
            uri: `spotify:track:mock-${playlistId}`,
            type: "track",
            title: playlist.sampleTitle,
            artists: [{ id: "artist-quick", name: playlist.sampleArtist }],
            albumOrShowName: playlist.description,
            artworkUrl: playlist.imageUrl,
            durationMs: 228_000,
          },
          timestamp: Date.now(),
        };
      });
    },
    [playlists, updatePlayback],
  );

  const selectLikedSongs = useCallback(() => {
    setSelectedShortcutId(LIKED_SONGS_SHORTCUT.id);
    updatePlayback((prev) => {
      const base = prev ?? createPlayingState();
      return {
        ...base,
        isPlaying: true,
        progressMs: 0,
        context: {
          type: "collection",
          uri: "spotify:collection:liked",
          name: "Colección personal",
        },
        item: {
          id: "track-liked",
          uri: "spotify:track:mock-liked",
          type: "track",
          title: "Tus canciones",
          artists: [{ id: "liked", name: "Me gusta" }],
          albumOrShowName: "Colección personal",
          artworkUrl: null,
          durationMs: 210_000,
        },
        timestamp: Date.now(),
      };
    });
  }, [updatePlayback]);

  const changeScenario = useCallback(
    async (next: MockScenario) => {
      setActiveMockScenario(next);
      setScenario(next);
      await refresh();
    },
    [refresh],
  );

  const status: DockUiStatus = isOffline
    ? "offline"
    : isLoading || scenario === "loading"
      ? "loading"
      : deriveStatus(scenario, playback, devices, errorMessage);

  const viewModel: PlayerDockViewModel = {
    status,
    playback,
    devices,
    playlists,
    selectedPlaylistId: selectedShortcutId,
    errorMessage,
    scenario,
  };

  return {
    config,
    viewModel,
    likedShortcut: LIKED_SONGS_SHORTCUT,
    actions: {
      refresh,
      togglePlay,
      skipNext,
      skipPrevious,
      seek,
      setVolume,
      toggleShuffle,
      cycleRepeat,
      selectDevice,
      selectPlaylist,
      selectLikedSongs,
      changeScenario,
    },
  };
}
