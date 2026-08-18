import { describe, expect, it } from "vitest";

import type { BeforeInstallPromptEventLike } from "@/pwa/installManager";
import { resolveInstallState } from "@/pwa/installManager";

describe("resolveInstallState", () => {
  it("marca installed tras appinstalled", () => {
    expect(
      resolveInstallState({
        deferredPrompt: null,
        appInstalledEvent: true,
        displayMode: "browser",
      }),
    ).toBe("installed");
  });

  it("marca installed en standalone", () => {
    expect(
      resolveInstallState({
        deferredPrompt: null,
        appInstalledEvent: false,
        displayMode: "standalone",
      }),
    ).toBe("installed");
  });

  it("marca installable con beforeinstallprompt diferido", () => {
    const deferred = {
      prompt: async () => undefined,
      userChoice: Promise.resolve({ outcome: "accepted" as const, platform: "web" }),
    } as BeforeInstallPromptEventLike;

    expect(
      resolveInstallState({
        deferredPrompt: deferred,
        appInstalledEvent: false,
        displayMode: "browser",
      }),
    ).toBe("installable");
  });
});
