import { afterEach, describe, expect, it, vi } from "vitest";

import { resetInstallPromptStoreForTests } from "@/pwa/installPromptStore";
import { getPwaDiagnostics } from "@/pwa/pwaDiagnostics";
import { resetWakeLockRegistryForTests, setActiveWakeLockStatus } from "@/pwa/wakeLockRegistry";

describe("getPwaDiagnostics", () => {
  afterEach(() => {
    resetInstallPromptStoreForTests();
    resetWakeLockRegistryForTests();
    vi.restoreAllMocks();
  });

  it("expone snapshot seguro sin secretos", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query.includes("standalone"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    Object.defineProperty(document, "fullscreenEnabled", {
      configurable: true,
      value: true,
    });
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      value: null,
    });
    setActiveWakeLockStatus("inactive");

    const snap = getPwaDiagnostics();
    expect(snap.displayMode).toBe("standalone");
    expect(snap.installed).toBe(true);
    expect(snap.installPromptAvailable).toBe(false);
    expect(snap.online).toBeTypeOf("boolean");
    expect(snap.fullscreenSupported).toBe(true);
    expect(snap.fullscreenActive).toBe(false);
    expect(snap.dockModePreferred).toBeTypeOf("boolean");
    expect(JSON.stringify(snap)).not.toMatch(/token|secret|Bearer/i);
  });

  it("reporta wakeLockActive desde el registry", () => {
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: { request: vi.fn() },
    });
    setActiveWakeLockStatus("active");
    expect(getPwaDiagnostics().wakeLockActive).toBe(true);
    expect(getPwaDiagnostics().wakeLockSupported).toBe(true);
  });
});
