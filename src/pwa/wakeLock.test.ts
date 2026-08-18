import { afterEach, describe, expect, it, vi } from "vitest";

import { isWakeLockSupported, ScreenWakeLockController } from "@/pwa/wakeLock";

describe("ScreenWakeLockController", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("unsupported sin wakeLock en navigator", () => {
    const original = navigator.wakeLock;
    // @ts-expect-error test override
    delete navigator.wakeLock;
    expect(isWakeLockSupported()).toBe(false);
    const controller = new ScreenWakeLockController();
    expect(controller.getStatus()).toBe("unsupported");
    // restore
    if (original) {
      Object.defineProperty(navigator, "wakeLock", {
        configurable: true,
        value: original,
      });
    }
  });

  it("activa wake lock con éxito", async () => {
    const listeners = new Set<() => void>();
    const sentinel = {
      released: false,
      release: vi.fn(async () => {
        sentinel.released = true;
        listeners.forEach((fn) => fn());
      }),
      addEventListener: vi.fn((_type: string, fn: () => void) => {
        listeners.add(fn);
      }),
      removeEventListener: vi.fn((_type: string, fn: () => void) => {
        listeners.delete(fn);
      }),
    };

    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: {
        request: vi.fn(async () => sentinel),
      },
    });

    const statuses: string[] = [];
    const controller = new ScreenWakeLockController((s) => statuses.push(s));
    await expect(controller.request()).resolves.toBe("active");
    expect(controller.getStatus()).toBe("active");
    expect(statuses).toContain("active");
  });

  it("marca inactive cuando el sistema libera el sentinel", async () => {
    const releaseHandlers: Array<() => void> = [];
    const sentinel = {
      released: false,
      release: vi.fn(async () => undefined),
      addEventListener: vi.fn((_type: string, fn: () => void) => {
        releaseHandlers.push(fn);
      }),
      removeEventListener: vi.fn(),
    };

    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: {
        request: vi.fn(async () => sentinel),
      },
    });

    const controller = new ScreenWakeLockController();
    await controller.request();
    expect(controller.getStatus()).toBe("active");
    releaseHandlers.forEach((fn) => fn());
    expect(controller.getStatus()).toBe("inactive");
  });

  it("reacquire tras release del sistema", async () => {
    const releaseHandlers: Array<() => void> = [];
    const request = vi.fn(async () => {
      const sentinel = {
        released: false,
        release: vi.fn(async () => undefined),
        addEventListener: vi.fn((_type: string, fn: () => void) => {
          releaseHandlers.push(fn);
        }),
        removeEventListener: vi.fn(),
      };
      return sentinel;
    });

    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: { request },
    });

    const controller = new ScreenWakeLockController();
    await controller.request();
    expect(request).toHaveBeenCalledTimes(1);
    releaseHandlers.splice(0).forEach((fn) => fn());
    await controller.request();
    expect(request).toHaveBeenCalledTimes(2);
    expect(controller.getStatus()).toBe("active");
  });
});
