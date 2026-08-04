import type { MockScenario } from "@/spotify/mock/scenarios";
import type { PlaybackState, QuickPlaylist, SpotifyDevice } from "@/spotify/types";

export type DockUiStatus =
  | "ready"
  | "loading"
  | "empty"
  | "no-device"
  | "restricted"
  | "offline"
  | "error"
  | "unauthenticated";

export interface PlayerDockViewModel {
  status: DockUiStatus;
  playback: PlaybackState | null;
  devices: SpotifyDevice[];
  playlists: QuickPlaylist[];
  selectedPlaylistId: string | null;
  errorMessage: string | null;
  scenario: MockScenario;
}

export interface ProgressBounds {
  progressMs: number;
  durationMs: number;
  ratio: number;
}
