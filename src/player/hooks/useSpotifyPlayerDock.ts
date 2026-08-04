import { useMemo } from "react";

import { useAuth } from "@/auth/useAuth";
import { useDevices } from "@/devices/useDevices";
import { toDockDevices, toDockPlayback } from "@/playback/dockAdapter";
import { DEFAULT_CAPABILITIES } from "@/playback/playback.types";
import { usePlayback } from "@/playback/usePlayback";
import { usePlayerCommands } from "@/player/commands/PlayerCommandsProvider";
import type { DockUiStatus, PlayerDockViewModel } from "@/player/player.types";
import { LIKED_SONGS_SHORTCUT } from "@/spotify/mock/fixtures";
import type { MockScenario } from "@/spotify/mock/scenarios";

function mapStatus(input: {
  playbackStatus: string;
  devicesStatus: string;
  online: boolean;
  hasItem: boolean;
  restricted: boolean;
  devicesEmpty: boolean;
}): DockUiStatus {
  if (!input.online) {
    return "offline";
  }
  if (input.playbackStatus === "loading" && !input.hasItem) {
    return "loading";
  }
  if (input.playbackStatus === "error" && !input.hasItem) {
    return "error";
  }
  if (
    input.playbackStatus === "none" ||
    (input.playbackStatus === "ready" && !input.hasItem)
  ) {
    return "empty";
  }
  if (input.devicesEmpty && input.devicesStatus === "empty") {
    return "no-device";
  }
  if (input.restricted) {
    return "restricted";
  }
  if (
    input.playbackStatus === "ready" ||
    input.playbackStatus === "stale" ||
    input.playbackStatus === "rate-limited"
  ) {
    return "ready";
  }
  if (input.hasItem) {
    return "ready";
  }
  return "loading";
}

/**
 * Estado del dock en modo Spotify con comandos reales (Sprint 3).
 */
export function useSpotifyPlayerDock() {
  const auth = useAuth();
  const playbackApi = usePlayback();
  const devicesApi = useDevices();
  const commands = usePlayerCommands();

  const dockPlayback = useMemo(() => {
    if (!playbackApi.playback) {
      return null;
    }
    const base = toDockPlayback(playbackApi.playback);
    const progress =
      commands.seekInteraction.kind === "dragging" ||
      commands.seekInteraction.kind === "submitting"
        ? commands.seekInteraction.valueMs
        : (playbackApi.displayProgressMs ?? base.progressMs);
    return { ...base, progressMs: progress };
  }, [playbackApi.playback, playbackApi.displayProgressMs, commands.seekInteraction]);

  const devices = useMemo(() => toDockDevices(devicesApi.devices), [devicesApi.devices]);

  const hasItem = Boolean(dockPlayback?.item);
  const status = mapStatus({
    playbackStatus: playbackApi.status,
    devicesStatus: devicesApi.status,
    online: playbackApi.online,
    hasItem,
    restricted: Boolean(dockPlayback?.device?.isRestricted),
    devicesEmpty: devices.length === 0,
  });

  const errorMessage =
    commands.commandState.lastError?.userMessage ??
    (playbackApi.error && playbackApi.status === "error" && !hasItem
      ? playbackApi.error.userMessage
      : null);

  const viewModel: PlayerDockViewModel = {
    status,
    playback: dockPlayback,
    devices,
    playlists: [],
    selectedPlaylistId: null,
    errorMessage,
    scenario: "playing" as MockScenario,
  };

  const caps = playbackApi.playback?.capabilities ?? DEFAULT_CAPABILITIES;
  const blocked =
    commands.commandsBlockedUntil !== null && Date.now() < commands.commandsBlockedUntil;

  return {
    config: auth.config,
    viewModel,
    likedShortcut: LIKED_SONGS_SHORTCUT,
    playbackMeta: {
      status: playbackApi.status,
      error: playbackApi.error,
      privateSession: Boolean(playbackApi.playback?.privateSession),
      content: playbackApi.playback?.content ?? null,
      spotifyUrl: playbackApi.playback?.content?.spotifyUrl ?? null,
      explicit: Boolean(playbackApi.playback?.content?.explicit),
      online: playbackApi.online,
      capabilities: caps,
    },
    devicesMeta: {
      status: devicesApi.status,
      error: devicesApi.error,
      setPopoverOpen: devicesApi.setPopoverOpen,
      popoverOpen: devicesApi.popoverOpen,
      transferringDeviceId: commands.transferringDeviceId,
    },
    commands,
    writeDisabled: false,
    commandsBlocked: blocked,
    actions: {
      refresh: async () => {
        await Promise.all([playbackApi.refreshNow(), devicesApi.refreshNow()]);
      },
      togglePlay: () => {
        if (playbackApi.playback?.isPlaying) {
          void commands.pause();
        } else {
          void commands.resume();
        }
      },
      skipNext: () => {
        void commands.next();
      },
      skipPrevious: () => {
        void commands.previousOrRestart();
      },
      seek: (ms: number) => {
        void commands.commitSeek(ms);
      },
      setVolume: (v: number) => {
        void commands.commitVolume(v);
      },
      toggleShuffle: () => {
        void commands.toggleShuffle();
      },
      cycleRepeat: () => {
        void commands.cycleRepeat();
      },
      selectDevice: (deviceId: string | null) => {
        if (deviceId) {
          void commands.transferTo(deviceId);
        }
      },
      selectPlaylist: () => undefined,
      selectLikedSongs: () => undefined,
      changeScenario: async () => undefined,
    },
  };
}
