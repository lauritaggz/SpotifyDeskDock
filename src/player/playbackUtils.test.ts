import { describe, expect, it } from "vitest";

import { advanceProgress } from "@/player/hooks/useProgressTicker";
import { clampVolume, nextRepeatMode, normalizeProgress } from "@/player/playbackUtils";
import {
  parseDevice,
  parseDeviceList,
  parsePlaybackState,
} from "@/spotify/mock/parsePlayback";

describe("normalizeProgress", () => {
  it("normaliza progreso dentro del rango", () => {
    expect(normalizeProgress(50_000, 100_000)).toEqual({
      progressMs: 50_000,
      durationMs: 100_000,
      ratio: 0.5,
    });
  });

  it("recorta progreso por encima de duración", () => {
    expect(normalizeProgress(150_000, 100_000).progressMs).toBe(100_000);
  });

  it("tolera valores nulos", () => {
    expect(normalizeProgress(null, null)).toEqual({
      progressMs: 0,
      durationMs: 0,
      ratio: 0,
    });
  });
});

describe("clampVolume", () => {
  it("limita entre 0 y 100", () => {
    expect(clampVolume(-10)).toBe(0);
    expect(clampVolume(150)).toBe(100);
    expect(clampVolume(42.6)).toBe(43);
  });

  it("trata nulos como 0", () => {
    expect(clampVolume(null)).toBe(0);
    expect(clampVolume(undefined)).toBe(0);
  });
});

describe("nextRepeatMode", () => {
  it("cicla off → context → track → off", () => {
    expect(nextRepeatMode("off")).toBe("context");
    expect(nextRepeatMode("context")).toBe("track");
    expect(nextRepeatMode("track")).toBe("off");
  });
});

describe("advanceProgress", () => {
  it("avanza solo si está reproduciendo y visible", () => {
    expect(
      advanceProgress(1000, 500, 5000, {
        isPlaying: true,
        isVisible: true,
        hasItem: true,
      }),
    ).toBe(1500);
  });

  it("no avanza si está pausado u oculto", () => {
    expect(
      advanceProgress(1000, 500, 5000, {
        isPlaying: false,
        isVisible: true,
        hasItem: true,
      }),
    ).toBe(1000);
    expect(
      advanceProgress(1000, 500, 5000, {
        isPlaying: true,
        isVisible: false,
        hasItem: true,
      }),
    ).toBe(1000);
  });

  it("no supera la duración", () => {
    expect(
      advanceProgress(4800, 500, 5000, {
        isPlaying: true,
        isVisible: true,
        hasItem: true,
      }),
    ).toBe(5000);
  });
});

describe("parsePlaybackState", () => {
  it("parsea payload completo", () => {
    const state = parsePlaybackState({
      is_playing: true,
      progress_ms: 1200,
      shuffle_state: true,
      repeat_state: "track",
      item: {
        id: "t1",
        name: "Tema",
        type: "track",
        duration_ms: 2000,
        artists: [{ id: "a1", name: "Artista" }],
        album: { name: "Álbum", images: [{ url: "/x.svg" }] },
      },
      device: {
        id: "d1",
        name: "PC",
        type: "computer",
        volume_percent: 30,
        is_active: true,
        is_restricted: false,
        supports_volume: true,
      },
    });

    expect(state?.item?.title).toBe("Tema");
    expect(state?.device?.volumePercent).toBe(30);
    expect(state?.shuffle).toBe(true);
  });

  it("tolera campos nulos e incompletos", () => {
    const state = parsePlaybackState({
      is_playing: false,
      item: { type: "unknown" },
      device: { name: "Solo nombre" },
    });

    expect(state?.item?.title).toBeNull();
    expect(state?.item?.artists).toEqual([]);
    expect(state?.device?.id).toBeNull();
    expect(state?.progressMs).toBeNull();
  });

  it("devuelve null para valores inválidos", () => {
    expect(parsePlaybackState(null)).toBeNull();
    expect(parsePlaybackState("x")).toBeNull();
  });
});

describe("parseDevice", () => {
  it("rechaza dispositivos sin nombre", () => {
    expect(parseDevice({ id: "1" })).toBeNull();
  });

  it("parsea listas con entradas inválidas", () => {
    const devices = parseDeviceList({
      devices: [{ name: "OK", type: "speaker" }, { id: "bad" }, null],
    });
    expect(devices).toHaveLength(1);
    expect(devices[0]?.name).toBe("OK");
  });
});
