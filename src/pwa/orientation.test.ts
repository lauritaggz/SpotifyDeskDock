import { afterEach, describe, expect, it, vi } from "vitest";

import { getOrientationStatus, tryLockLandscape } from "@/pwa/orientation";

describe("orientation", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("unsupported sin screen.orientation.lock", () => {
    Object.defineProperty(window, "screen", {
      configurable: true,
      value: {},
    });
    expect(getOrientationStatus(false)).toBe("unsupported");
  });

  it("degrada silenciosamente si lock rechaza", async () => {
    Object.defineProperty(window, "screen", {
      configurable: true,
      value: {
        orientation: {
          lock: vi.fn(async () => {
            throw new Error("not allowed");
          }),
          unlock: vi.fn(),
        },
      },
    });
    await expect(tryLockLandscape()).resolves.toBe("preferred");
  });
});
