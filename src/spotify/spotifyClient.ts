import { loadAppConfig } from "@/config/env";
import type { SpotifyClient } from "@/spotify/contracts/spotifyClient.contract";
import { createMockSpotifyClient } from "@/spotify/mock/mockSpotifyClient";

let clientInstance: SpotifyClient | null = null;

/**
 * Factory del cliente Spotify para reproducción/dispositivos/playlists.
 * Sprint 1: el dock sigue usando mock aunque VITE_DATA_MODE=spotify
 * (la identidad real va por AuthProvider + SpotifyApiClient /me).
 */
export function getSpotifyClient(): SpotifyClient {
  if (clientInstance) {
    return clientInstance;
  }

  // El cliente de dock permanece mock en Sprint 1.
  void loadAppConfig();
  clientInstance = createMockSpotifyClient();
  return clientInstance;
}

export function resetSpotifyClient(): void {
  clientInstance = null;
}
