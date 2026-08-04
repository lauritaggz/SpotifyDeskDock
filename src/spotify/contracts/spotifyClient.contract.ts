import type { PlaybackState, QuickPlaylist, SpotifyDevice } from "@/spotify/types";

/**
 * Contrato desacoplado del cliente Spotify.
 * Sprint 0: implementación mock.
 * Sprint 1+: implementación HTTP real contra Spotify Web API.
 */
export interface SpotifyClient {
  getCurrentPlayback(): Promise<PlaybackState | null>;
  getAvailableDevices(): Promise<SpotifyDevice[]>;
  getQuickPlaylists(): Promise<QuickPlaylist[]>;
}
