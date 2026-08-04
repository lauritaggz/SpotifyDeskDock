import { loadAppConfig } from "@/config/env";
import type { SpotifyClient } from "@/spotify/contracts/spotifyClient.contract";
import {
  createIncompleteState,
  createPausedState,
  createPlayingState,
  createRestrictedDeviceState,
  MOCK_DEVICES,
  MOCK_PLAYLISTS,
} from "@/spotify/mock/fixtures";
import {
  type MockScenario,
  resolveInitialScenario,
  storeScenario,
} from "@/spotify/mock/scenarios";
import { SpotifyClientError } from "@/spotify/spotifyErrors";
import type { PlaybackState, QuickPlaylist, SpotifyDevice } from "@/spotify/types";

let activeScenario: MockScenario = resolveInitialScenario(loadAppConfig().mockScenario);

let localPlayback: PlaybackState | null = createPlayingState();
let localDevices: SpotifyDevice[] = structuredClone(MOCK_DEVICES);
const localPlaylists: QuickPlaylist[] = structuredClone(MOCK_PLAYLISTS);

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function applyScenario(scenario: MockScenario): void {
  activeScenario = scenario;
  storeScenario(scenario);

  switch (scenario) {
    case "playing":
      localDevices = structuredClone(MOCK_DEVICES);
      localPlayback = createPlayingState({
        device: localDevices.find((d) => d.isActive) ?? null,
      });
      break;
    case "paused":
      localDevices = structuredClone(MOCK_DEVICES);
      localPlayback = createPausedState();
      break;
    case "empty":
      localDevices = structuredClone(MOCK_DEVICES);
      localPlayback = null;
      break;
    case "no-device":
      localDevices = [];
      localPlayback = createPlayingState({ device: null });
      break;
    case "restricted":
      localDevices = structuredClone(MOCK_DEVICES);
      localPlayback = createRestrictedDeviceState();
      break;
    case "incomplete":
      localDevices = structuredClone(MOCK_DEVICES);
      localPlayback = createIncompleteState();
      break;
    case "error":
    case "unauthenticated":
    case "loading":
      break;
  }
}

applyScenario(activeScenario);

export function getActiveMockScenario(): MockScenario {
  return activeScenario;
}

export function setActiveMockScenario(scenario: MockScenario): void {
  applyScenario(scenario);
}

export function getLocalPlayback(): PlaybackState | null {
  return localPlayback;
}

export function setLocalPlayback(next: PlaybackState | null): void {
  localPlayback = next;
}

export function getLocalDevices(): SpotifyDevice[] {
  return localDevices;
}

export function setLocalDevices(next: SpotifyDevice[]): void {
  localDevices = next;
}

export function getLocalPlaylists(): QuickPlaylist[] {
  return localPlaylists;
}

export function createMockSpotifyClient(): SpotifyClient {
  return {
    async getCurrentPlayback() {
      if (activeScenario === "loading") {
        await delay(800);
      }

      if (activeScenario === "error") {
        throw new SpotifyClientError(
          "El servicio no responde temporalmente.",
          "SERVER_ERROR",
          { status: 503, retryable: true },
        );
      }

      if (activeScenario === "unauthenticated") {
        throw new SpotifyClientError("Sesión de Spotify no conectada.", "UNAUTHORIZED", {
          status: 401,
          retryable: false,
        });
      }

      if (activeScenario === "empty") {
        return null;
      }

      return localPlayback ? structuredClone(localPlayback) : null;
    },

    async getAvailableDevices() {
      if (activeScenario === "error") {
        throw new SpotifyClientError(
          "No se pudieron obtener los dispositivos.",
          "SERVER_ERROR",
          { status: 503, retryable: true },
        );
      }

      if (activeScenario === "unauthenticated") {
        throw new SpotifyClientError("Sesión de Spotify no conectada.", "UNAUTHORIZED", {
          status: 401,
          retryable: false,
        });
      }

      if (activeScenario === "no-device") {
        return [];
      }

      return structuredClone(localDevices);
    },

    async getQuickPlaylists() {
      return structuredClone(localPlaylists);
    },
  };
}
