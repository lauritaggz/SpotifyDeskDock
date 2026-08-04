import { describe, expect, it } from "vitest";

import {
  mapPlaybackApiPayload,
  mapPlaybackState,
  mapSpotifyDevice,
  mapSpotifyDevices,
} from "@/spotify/playerApi.mapper";

const trackPayload = {
  is_playing: true,
  progress_ms: 12_000,
  shuffle_state: true,
  repeat_state: "context",
  timestamp: 1_700_000_000_000,
  device: {
    id: "dev-1",
    name: "Echo",
    type: "Speaker",
    is_active: true,
    is_private_session: false,
    is_restricted: false,
    volume_percent: 55,
    supports_volume: true,
  },
  context: {
    type: "playlist",
    uri: "spotify:playlist:abc",
    external_urls: { spotify: "https://open.spotify.com/playlist/abc" },
  },
  item: {
    id: "tr1",
    uri: "spotify:track:tr1",
    type: "track",
    name: "Night Drive",
    explicit: true,
    duration_ms: 210_000,
    artists: [{ id: "a1", name: "Nova" }],
    album: {
      name: "Horizons",
      images: [
        { url: "https://i.scdn.co/small.jpg", width: 64, height: 64 },
        { url: "https://i.scdn.co/large.jpg", width: 640, height: 640 },
      ],
    },
    external_urls: { spotify: "https://open.spotify.com/track/tr1" },
  },
};

describe("playerApi.mapper", () => {
  it("mapea track completo", () => {
    const result = mapPlaybackApiPayload(trackPayload);
    expect(result.kind).toBe("active");
    if (result.kind !== "active") {
      return;
    }
    expect(result.playback.content?.type).toBe("track");
    expect(result.playback.content?.title).toBe("Night Drive");
    expect(result.playback.content?.creators).toEqual(["Nova"]);
    expect(result.playback.content?.secondaryText).toBe("Horizons");
    expect(result.playback.content?.artworkUrl).toBe("https://i.scdn.co/large.jpg");
    expect(result.playback.content?.explicit).toBe(true);
    expect(result.playback.progressMs).toBe(12_000);
    expect(result.playback.shuffle).toBe(true);
    expect(result.playback.repeat).toBe("context");
    expect(result.playback.device?.name).toBe("Echo");
    expect(result.playback.capabilities.canPause).toBe(true);
  });

  it("mapea episode", () => {
    const result = mapPlaybackState({
      is_playing: false,
      progress_ms: 1000,
      item: {
        type: "episode",
        name: "Capítulo 3",
        duration_ms: 3_600_000,
        explicit: false,
        images: [{ url: "https://i.scdn.co/ep.jpg", width: 300, height: 300 }],
        show: { name: "Tech Daily", publisher: "Acme Audio" },
        external_urls: { spotify: "https://open.spotify.com/episode/e1" },
      },
    });
    expect(result?.content?.type).toBe("episode");
    expect(result?.content?.creators).toEqual(["Acme Audio"]);
    expect(result?.content?.secondaryText).toBe("Tech Daily");
    expect(result?.content?.artworkUrl).toContain("ep.jpg");
  });

  it("null / none", () => {
    expect(mapPlaybackApiPayload(null).kind).toBe("none");
    expect(mapPlaybackState(null)).toBeNull();
  });

  it("unknown type", () => {
    const result = mapPlaybackState({
      is_playing: true,
      item: { type: "audiobook", name: "Libro" },
    });
    expect(result?.content?.type).toBe("unknown");
    expect(result?.content?.title).toBe("Libro");
  });

  it("artistas e imágenes vacías", () => {
    const result = mapPlaybackState({
      is_playing: true,
      item: {
        type: "track",
        name: "Solo",
        duration_ms: 1000,
        artists: [],
        album: { name: "A", images: [] },
      },
    });
    expect(result?.content?.creators).toEqual([]);
    expect(result?.content?.artworkUrl).toBeNull();
  });

  it("progress null y clamps", () => {
    const result = mapPlaybackState({
      is_playing: true,
      progress_ms: 999_999,
      item: { type: "track", name: "X", duration_ms: 1000 },
    });
    expect(result?.progressMs).toBe(1000);

    const nullProgress = mapPlaybackState({
      is_playing: true,
      progress_ms: null,
      item: { type: "track", name: "X", duration_ms: 1000 },
    });
    expect(nullProgress?.progressMs).toBeNull();
  });

  it("device id null, volumen null y clamp", () => {
    const device = mapSpotifyDevice({
      id: null,
      name: "TV",
      type: "TV",
      volume_percent: 150,
      is_active: true,
    });
    expect(device?.id).toBeNull();
    expect(device?.volumePercent).toBe(100);

    const noVol = mapSpotifyDevice({
      name: "Phone",
      type: "Smartphone",
      volume_percent: null,
    });
    expect(noVol?.volumePercent).toBeNull();
  });

  it("repeat desconocido", () => {
    const result = mapPlaybackState({
      repeat_state: "weird",
      item: { type: "track", name: "X", duration_ms: 1 },
    });
    expect(result?.repeat).toBe("unknown");
  });

  it("disallows → capabilities", () => {
    const result = mapPlaybackState({
      is_playing: true,
      item: { type: "track", name: "X", duration_ms: 1 },
      actions: {
        disallows: {
          pausing: true,
          seeking: true,
          skipping_next: true,
          toggling_shuffle: true,
        },
      },
    });
    expect(result?.capabilities.canPause).toBe(false);
    expect(result?.capabilities.canSeek).toBe(false);
    expect(result?.capabilities.canSkipNext).toBe(false);
    expect(result?.capabilities.canToggleShuffle).toBe(false);
    expect(result?.capabilities.canResume).toBe(true);
  });

  it("lista devices vacía / restringido", () => {
    expect(mapSpotifyDevices({ devices: [] })).toEqual([]);
    const list = mapSpotifyDevices({
      devices: [{ name: "Locked", type: "Computer", is_restricted: true, id: "x" }],
    });
    expect(list[0]?.isRestricted).toBe(true);
  });
});
