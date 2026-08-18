import type { BeforeInstallPromptEventLike } from "@/pwa/installManager";

let deferredPrompt: BeforeInstallPromptEventLike | null = null;
let appInstalledEvent = false;

export function setDeferredInstallPrompt(
  event: BeforeInstallPromptEventLike | null,
): void {
  deferredPrompt = event;
}

export function markAppInstalledEvent(): void {
  appInstalledEvent = true;
  deferredPrompt = null;
}

export function isInstallPromptAvailable(): boolean {
  return deferredPrompt != null;
}

export function wasAppInstalledEvent(): boolean {
  return appInstalledEvent;
}

/** Solo tests. */
export function resetInstallPromptStoreForTests(): void {
  deferredPrompt = null;
  appInstalledEvent = false;
}
