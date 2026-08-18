import { detectDisplayMode, isStandaloneLike } from "@/pwa/displayMode";
import type { PwaInstallState } from "@/pwa/types";

export interface BeforeInstallPromptEventLike extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

type NavigatorWithStandalone = Navigator & { standalone?: boolean };

export function supportsServiceWorker(): boolean {
  return typeof navigator !== "undefined" && "serviceWorker" in navigator;
}

/** iOS/iPadOS Safari expone `navigator.standalone` aunque sea false. */
export function isIosManualInstallPlatform(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  return "standalone" in (navigator as NavigatorWithStandalone);
}

export function supportsBeforeInstallPrompt(): boolean {
  return typeof window !== "undefined" && "onbeforeinstallprompt" in window;
}

export function resolveInstallState(options: {
  deferredPrompt: BeforeInstallPromptEventLike | null;
  appInstalledEvent: boolean;
  displayMode?: ReturnType<typeof detectDisplayMode>;
}): PwaInstallState {
  const mode = options.displayMode ?? detectDisplayMode();

  if (options.appInstalledEvent || isStandaloneLike(mode)) {
    return "installed";
  }

  if (options.deferredPrompt) {
    return "installable";
  }

  if (!supportsServiceWorker()) {
    return "unsupported";
  }

  if (isIosManualInstallPlatform()) {
    return "ios-manual";
  }

  if (supportsBeforeInstallPrompt()) {
    return "unavailable";
  }

  return "desktop-manual";
}

export async function promptInstall(
  deferred: BeforeInstallPromptEventLike | null,
): Promise<"accepted" | "dismissed" | "unavailable"> {
  if (!deferred) {
    return "unavailable";
  }
  await deferred.prompt();
  const choice = await deferred.userChoice;
  return choice.outcome;
}
