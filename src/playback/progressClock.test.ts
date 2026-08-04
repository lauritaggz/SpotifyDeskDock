import { describe, expect, it } from "vitest";

import { ProgressClock } from "@/playback/progressClock";

describe("ProgressClock", () => {
  it("avanza mientras reproduce y está visible", () => {
    const clock = new ProgressClock();
    clock.reconcile({
      itemKey: "a",
      progressMs: 1000,
      durationMs: 10_000,
      isPlaying: true,
      visible: true,
      now: 100,
    });
    expect(clock.getDisplayProgress(600)).toBe(1500);
  });

  it("no avanza en pausa", () => {
    const clock = new ProgressClock();
    clock.reconcile({
      itemKey: "a",
      progressMs: 1000,
      durationMs: 10_000,
      isPlaying: false,
      visible: true,
      now: 100,
    });
    expect(clock.getDisplayProgress(5000)).toBe(1000);
  });

  it("clamp a duración", () => {
    const clock = new ProgressClock();
    clock.reconcile({
      itemKey: "a",
      progressMs: 9500,
      durationMs: 10_000,
      isPlaying: true,
      visible: true,
      now: 0,
    });
    expect(clock.getDisplayProgress(2000)).toBe(10_000);
  });

  it("reinicia al cambiar item", () => {
    const clock = new ProgressClock();
    clock.reconcile({
      itemKey: "a",
      progressMs: 5000,
      durationMs: 10_000,
      isPlaying: true,
      visible: true,
      now: 0,
    });
    clock.reconcile({
      itemKey: "b",
      progressMs: 100,
      durationMs: 10_000,
      isPlaying: true,
      visible: true,
      now: 1000,
    });
    expect(clock.getDisplayProgress(1000)).toBe(100);
  });

  it("se detiene al ocultar", () => {
    const clock = new ProgressClock();
    clock.reconcile({
      itemKey: "a",
      progressMs: 1000,
      durationMs: 10_000,
      isPlaying: true,
      visible: true,
      now: 0,
    });
    clock.setVisible(false, 2000);
    expect(clock.getDisplayProgress(2000)).toBe(3000);
    expect(clock.getDisplayProgress(8000)).toBe(3000);
  });

  it("reconcilia respuesta", () => {
    const clock = new ProgressClock();
    clock.reconcile({
      itemKey: "a",
      progressMs: 1000,
      durationMs: 10_000,
      isPlaying: true,
      visible: true,
      now: 0,
    });
    clock.reconcile({
      itemKey: "a",
      progressMs: 2500,
      durationMs: 10_000,
      isPlaying: true,
      visible: true,
      now: 5000,
    });
    expect(clock.getDisplayProgress(5000)).toBe(2500);
  });
});
