import { afterEach, describe, expect, it, vi } from "vitest";

import { detectDisplayMode, isStandaloneLike } from "@/pwa/displayMode";

describe("detectDisplayMode", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("detecta standalone vía matchMedia", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query.includes("standalone"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    expect(detectDisplayMode()).toBe("standalone");
    expect(isStandaloneLike()).toBe(true);
  });

  it("detecta fullscreen vía matchMedia", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query.includes("fullscreen"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    expect(detectDisplayMode()).toBe("fullscreen");
  });

  it("usa navigator.standalone en iOS", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: false,
        media: "",
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    Object.defineProperty(navigator, "standalone", {
      configurable: true,
      value: true,
    });
    expect(detectDisplayMode()).toBe("standalone");
  });

  it("cae a browser cuando no hay display-mode especial", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query.includes("browser"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    Object.defineProperty(navigator, "standalone", {
      configurable: true,
      value: undefined,
    });
    expect(detectDisplayMode()).toBe("browser");
  });
});
