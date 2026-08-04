import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AdaptivePoller,
  nextDevicesIntervalMs,
  nextPlaybackIntervalMs,
  PLAYBACK_POLL,
} from "@/playback/playbackPolling";

describe("playbackPolling", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("cadencias correctas", () => {
    expect(nextPlaybackIntervalMs({ kind: "playing", networkFailureCount: 0 })).toBe(
      PLAYBACK_POLL.playingVisible,
    );
    expect(nextPlaybackIntervalMs({ kind: "paused", networkFailureCount: 0 })).toBe(
      PLAYBACK_POLL.pausedVisible,
    );
    expect(nextPlaybackIntervalMs({ kind: "none", networkFailureCount: 0 })).toBe(
      PLAYBACK_POLL.noneVisible,
    );
    expect(nextPlaybackIntervalMs({ kind: "network", networkFailureCount: 0 })).toBe(
      5_000,
    );
    expect(nextPlaybackIntervalMs({ kind: "network", networkFailureCount: 3 })).toBe(
      60_000,
    );
    expect(nextDevicesIntervalMs({ empty: false, popoverOpen: false })).toBe(30_000);
    expect(nextDevicesIntervalMs({ empty: true, popoverOpen: false })).toBe(20_000);
    expect(nextDevicesIntervalMs({ empty: false, popoverOpen: true })).toBe(0);
  });

  it("no duplica ciclos y aborta al dispose", async () => {
    vi.useFakeTimers();
    let runs = 0;
    const poller = new AdaptivePoller(async () => {
      runs += 1;
      return 1000;
    });
    poller.start(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(runs).toBe(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(runs).toBe(2);
    poller.dispose();
    await vi.advanceTimersByTimeAsync(5000);
    expect(runs).toBe(2);
  });
});
