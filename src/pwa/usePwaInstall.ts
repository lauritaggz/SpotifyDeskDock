import { useCallback, useEffect, useState } from "react";

import { detectDisplayMode } from "@/pwa/displayMode";
import {
  type BeforeInstallPromptEventLike,
  promptInstall,
  resolveInstallState,
} from "@/pwa/installManager";
import {
  markAppInstalledEvent,
  setDeferredInstallPrompt,
} from "@/pwa/installPromptStore";
import type { PwaInstallState } from "@/pwa/types";
import { usePwaDisplayMode } from "@/pwa/usePwaDisplayMode";

export interface PwaInstallApi {
  state: PwaInstallState;
  canPrompt: boolean;
  install: () => Promise<"accepted" | "dismissed" | "unavailable">;
}

export function usePwaInstall(): PwaInstallApi {
  const displayMode = usePwaDisplayMode();
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEventLike | null>(null);
  const [appInstalledEvent, setAppInstalledEvent] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      const promptEvent = event as BeforeInstallPromptEventLike;
      setDeferredPrompt(promptEvent);
      setDeferredInstallPrompt(promptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setAppInstalledEvent(true);
      markAppInstalledEvent();
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const state = resolveInstallState({
    deferredPrompt,
    appInstalledEvent,
    displayMode: displayMode === "unknown" ? detectDisplayMode() : displayMode,
  });

  const install = useCallback(async () => {
    const outcome = await promptInstall(deferredPrompt);
    if (outcome === "accepted") {
      setDeferredPrompt(null);
      setDeferredInstallPrompt(null);
      setAppInstalledEvent(true);
      markAppInstalledEvent();
    }
    return outcome;
  }, [deferredPrompt]);

  return {
    state,
    canPrompt: state === "installable" && deferredPrompt != null,
    install,
  };
}

