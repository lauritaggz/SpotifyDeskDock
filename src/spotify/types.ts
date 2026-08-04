export type PlaybackItemType = "track" | "episode" | "unknown";

export type RepeatMode = "off" | "context" | "track";

export type DeviceType = "computer" | "smartphone" | "speaker" | "tv" | "unknown";

export interface SpotifyImage {
  url: string;
  width: number | null;
  height: number | null;
}

export interface PlaybackArtist {
  id: string | null;
  name: string;
}

export interface PlaybackItem {
  id: string | null;
  uri: string | null;
  type: PlaybackItemType;
  title: string | null;
  artists: readonly PlaybackArtist[];
  albumOrShowName: string | null;
  artworkUrl: string | null;
  durationMs: number | null;
}

export interface PlaybackContext {
  type: string | null;
  uri: string | null;
  name: string | null;
}

export interface SpotifyDevice {
  id: string | null;
  name: string;
  type: DeviceType;
  volumePercent: number | null;
  isActive: boolean;
  isRestricted: boolean;
  supportsVolume: boolean;
  isPrivateSession?: boolean;
}

export interface PlaybackState {
  isPlaying: boolean;
  progressMs: number | null;
  shuffle: boolean;
  repeat: RepeatMode;
  item: PlaybackItem | null;
  context: PlaybackContext | null;
  device: SpotifyDevice | null;
  timestamp: number;
}

export interface QuickPlaylist {
  id: string;
  name: string;
  uri: string;
  imageUrl: string | null;
  description: string | null;
  order: number;
  trackCount: number;
  thumbGradient: string;
  sampleTitle: string;
  sampleArtist: string;
  sampleContext: string;
}

export type DockShortcut =
  | {
      type: "liked-songs";
      id: "liked-songs";
      name: string;
      trackCount: number;
    }
  | {
      type: "playlist";
      id: string;
      name: string;
      uri: string;
      imageUrl?: string;
      trackCount: number;
      thumbGradient: string;
      sampleTitle: string;
      sampleArtist: string;
      sampleContext: string;
    };
