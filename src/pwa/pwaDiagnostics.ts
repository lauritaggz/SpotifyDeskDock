import { detectDisplayMode, isStandaloneLike } from "@/pwa/displayMode";
import { readDockModePreferred } from "@/pwa/dockModeStorage";
import { getFullscreenStatus, isFullscreenApiAvailable } from "@/pwa/fullscreen";
import {
  isInstallPromptAvailable,
  wasAppInstalledEvent,
} from "@/pwa/installPromptStore";
import { isOrientationLockSupported } from "@/pwa/orientation";
import { isWakeLockSupported } from "@/pwa/wakeLock";
import { getActiveWakeLockStatus } from "@/pwa/wakeLockRegistry";

export interface PwaDiagnosticsSnapshot {
  displayMode: string;
  installed: boolean;
  installPromptAvailable: boolean;
  serviceWorkerState: string;
  serviceWorkerVersion: string;
  online: boolean;
  fullscreenSupported: boolean;
  fullscreenActive: boolean;
  orientationSupported: boolean;
  wakeLockSupported: boolean;
  wakeLockActive: boolean;
  dockModePreferred: boolean;
}

function resolveServiceWorkerState(): string {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return "unsupported";
  }
  const controller = navigator.serviceWorker.controller;
  if (!controller) {
    return "no-controller";
  }
  return controller.state;
}

function resolveServiceWorkerVersion(): string {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return "—";
  }
  const scriptUrl = navigator.serviceWorker.controller?.scriptURL;
  if (!scriptUrl) {
    return "—";
  }
  try {
    const url = new URL(scriptUrl);
    return `${url.pathname}${url.search}` || "—";
  } catch {
    return "—";
  }
}

/** Snapshot seguro para Diagnostics — sin tokens ni datos Spotify. */
export function getPwaDiagnostics(): PwaDiagnosticsSnapshot {
  const displayMode = detectDisplayMode();
  const fullscreenStatus = getFullscreenStatus();
  const wakeStatus = getActiveWakeLockStatus();

  return {
    displayMode,
    installed: wasAppInstalledEvent() || isStandaloneLike(displayMode),
    installPromptAvailable: isInstallPromptAvailable(),
    serviceWorkerState: resolveServiceWorkerState(),
    serviceWorkerVersion: resolveServiceWorkerVersion(),
    online: typeof navigator === "undefined" ? true : navigator.onLine,
    fullscreenSupported: isFullscreenApiAvailable(),
    fullscreenActive: fullscreenStatus === "active",
    orientationSupported: isOrientationLockSupported(),
    wakeLockSupported: isWakeLockSupported(),
    wakeLockActive: isWakeLockSupported() && wakeStatus === "active",
    dockModePreferred: readDockModePreferred(),
  };
}
