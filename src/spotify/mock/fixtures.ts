import type {
  DockShortcut,
  PlaybackState,
  QuickPlaylist,
  SpotifyDevice,
} from "@/spotify/types";

export const MOCK_DEVICES: SpotifyDevice[] = [
  {
    id: "device-pc",
    name: "PC Escritorio",
    type: "computer",
    volumePercent: 65,
    isActive: true,
    isRestricted: false,
    supportsVolume: true,
  },
  {
    id: "device-echo",
    name: "Echo Dormitorio",
    type: "speaker",
    volumePercent: 40,
    isActive: false,
    isRestricted: false,
    supportsVolume: true,
  },
  {
    id: "device-tv",
    name: "Smart TV",
    type: "tv",
    volumePercent: 30,
    isActive: false,
    isRestricted: false,
    supportsVolume: true,
  },
];

export const MOCK_PLAYLISTS: QuickPlaylist[] = [
  {
    id: "pl-night-trip",
    name: "Viaje Nocturno",
    uri: "spotify:playlist:mock-night-trip",
    imageUrl: null,
    description: "Indie Acústico",
    order: 1,
    trackCount: 42,
    thumbGradient: "linear-gradient(145deg,#372a72,#ef7ba4)",
    sampleTitle: "Silencio",
    sampleArtist: "Entre Líneas",
    sampleContext: "Indie Acústico · Playlist",
  },
  {
    id: "pl-focus",
    name: "Enfoque Total",
    uri: "spotify:playlist:mock-focus",
    imageUrl: null,
    description: "Focus",
    order: 2,
    trackCount: 38,
    thumbGradient: "linear-gradient(145deg,#0e4c71,#6473dc)",
    sampleTitle: "Horizonte Azul",
    sampleArtist: "Calma Digital",
    sampleContext: "Focus · Playlist",
  },
  {
    id: "pl-chill",
    name: "Chill Vibes",
    uri: "spotify:playlist:mock-chill",
    imageUrl: null,
    description: "Chill",
    order: 3,
    trackCount: 56,
    thumbGradient: "linear-gradient(145deg,#187f85,#df8dae)",
    sampleTitle: "Aire de Verano",
    sampleArtist: "Costa Clara",
    sampleContext: "Chill · Playlist",
  },
  {
    id: "pl-gym",
    name: "Gym Mode",
    uri: "spotify:playlist:mock-gym",
    imageUrl: null,
    description: "Entrenamiento",
    order: 4,
    trackCount: 61,
    thumbGradient: "linear-gradient(145deg,#172d2b,#69dc7d)",
    sampleTitle: "Momentum",
    sampleArtist: "Pulse Theory",
    sampleContext: "Entrenamiento · Playlist",
  },
  {
    id: "pl-rock",
    name: "Rock Clásico",
    uri: "spotify:playlist:mock-rock",
    imageUrl: null,
    description: "Rock",
    order: 5,
    trackCount: 73,
    thumbGradient: "linear-gradient(145deg,#5e2f25,#e48b54)",
    sampleTitle: "Ruta Abierta",
    sampleArtist: "Voltage Road",
    sampleContext: "Rock · Playlist",
  },
];

export const LIKED_SONGS_SHORTCUT: Extract<DockShortcut, { type: "liked-songs" }> = {
  type: "liked-songs",
  id: "liked-songs",
  name: "Me gusta",
  trackCount: 128,
};

export function toDockPlaylistShortcut(playlist: QuickPlaylist): DockShortcut {
  const shortcut: DockShortcut = {
    type: "playlist",
    id: playlist.id,
    name: playlist.name,
    uri: playlist.uri,
    trackCount: playlist.trackCount,
    thumbGradient: playlist.thumbGradient,
    sampleTitle: playlist.sampleTitle,
    sampleArtist: playlist.sampleArtist,
    sampleContext: playlist.sampleContext,
  };

  if (playlist.imageUrl) {
    return { ...shortcut, imageUrl: playlist.imageUrl };
  }

  return shortcut;
}

export function createPlayingState(
  overrides: Partial<PlaybackState> = {},
): PlaybackState {
  const activeDevice = MOCK_DEVICES.find((d) => d.isActive) ?? MOCK_DEVICES[0]!;

  return {
    isPlaying: true,
    progressMs: 84_000,
    shuffle: true,
    repeat: "off",
    item: {
      id: "track-discovery",
      uri: "spotify:track:mock-discovery",
      type: "track",
      title: "One More Time",
      artists: [{ id: "artist-dp", name: "Daft Punk" }],
      albumOrShowName: "Discovery",
      artworkUrl: "/mock-artwork/discovery.svg",
      durationMs: 228_000,
    },
    context: {
      type: "album",
      uri: "spotify:album:mock-discovery",
      name: "Discovery",
    },
    device: activeDevice,
    timestamp: Date.now(),
    ...overrides,
  };
}

export function createPausedState(): PlaybackState {
  return createPlayingState({ isPlaying: false, progressMs: 45_000 });
}

export function createIncompleteState(): PlaybackState {
  return {
    isPlaying: true,
    progressMs: 12_000,
    shuffle: true,
    repeat: "context",
    item: {
      id: null,
      uri: null,
      type: "unknown",
      title: null,
      artists: [],
      albumOrShowName: null,
      artworkUrl: null,
      durationMs: null,
    },
    context: null,
    device: {
      id: null,
      name: "Dispositivo desconocido",
      type: "unknown",
      volumePercent: null,
      isActive: true,
      isRestricted: false,
      supportsVolume: false,
    },
    timestamp: Date.now(),
  };
}

export function createRestrictedDeviceState(): PlaybackState {
  return createPlayingState({
    isPlaying: false,
    device: {
      id: "device-restricted",
      name: "TV restringida",
      type: "tv",
      volumePercent: null,
      isActive: true,
      isRestricted: true,
      supportsVolume: false,
    },
  });
}
