import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getFullscreenStatus,
  isFullscreenApiAvailable,
  requestFullscreen,
} from "@/pwa/fullscreen";

describe("fullscreen", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("detecta API no disponible", () => {
    Object.defineProperty(document, "fullscreenEnabled", {
      configurable: true,
      value: false,
    });
    expect(isFullscreenApiAvailable()).toBe(false);
    expect(getFullscreenStatus()).toBe("unavailable");
  });

  it("reporta inactive cuando está habilitada sin elemento", () => {
    Object.defineProperty(document, "fullscreenEnabled", {
      configurable: true,
      value: true,
    });
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      value: null,
    });
    expect(getFullscreenStatus()).toBe("inactive");
  });

  it("requestFullscreen degrada si no hay API", async () => {
    Object.defineProperty(document, "fullscreenEnabled", {
      configurable: true,
      value: false,
    });
    await expect(requestFullscreen()).resolves.toBe("unavailable");
  });
});
