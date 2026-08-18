import { useCallback, useEffect, useState } from "react";

import { readDockModePreferred, writeDockModePreferred } from "@/pwa/dockModeStorage";
import {
  getOrientationStatus,
  tryLockLandscape,
  tryUnlockOrientation,
} from "@/pwa/orientation";
import type { DockModeCapabilities } from "@/pwa/types";
import { useFullscreen } from "@/pwa/useFullscreen";
import { useScreenWakeLock } from "@/pwa/useScreenWakeLock";

export interface DockModeApi {
  preferred: boolean;
  active: boolean;
  needsUserGesture: boolean;
  capabilities: DockModeCapabilities;
  activate: () => Promise<void>;
  deactivate: () => Promise<void>;
  exitFullscreenOnly: () => Promise<void>;
}

export function useDockMode(): DockModeApi {
  const fullscreen = useFullscreen();
  const wakeLock = useScreenWakeLock({ reacquireWhenVisible: true });
  const [preferred, setPreferred] = useState(() => readDockModePreferred());
  const [sessionActive, setSessionActive] = useState(false);
  const [orientationLocked, setOrientationLocked] = useState(false);
  const [restored, setRestored] = useState(false);

  // Restaurar preferencia: wake lock si es legal; nunca fullscreen automático.
  useEffect(() => {
    if (!preferred || restored) {
      return;
    }
    setRestored(true);
    void wakeLock.request();
  }, [preferred, restored, wakeLock]);

  const capabilities: DockModeCapabilities = {
    fullscreen:
      fullscreen.status === "unavailable"
        ? "unavailable"
        : fullscreen.status === "active"
          ? "active"
          : "inactive",
    orientation: getOrientationStatus(orientationLocked),
    wakeLock:
      wakeLock.status === "unsupported"
        ? "unavailable"
        : wakeLock.status === "active"
          ? "active"
          : "inactive",
  };

  const active =
    sessionActive ||
    (preferred &&
      (fullscreen.status === "active" || fullscreen.status === "unavailable") &&
      (wakeLock.status === "active" || wakeLock.status === "unsupported"));

  const needsUserGesture =
    preferred &&
    !sessionActive &&
    fullscreen.status !== "active" &&
    fullscreen.status !== "unavailable";

  const activate = useCallback(async () => {
    writeDockModePreferred(true);
    setPreferred(true);

    // Orden: fullscreen → landscape → wake lock. Cada uno es independiente.
    await fullscreen.enter();

    const orientationResult = await tryLockLandscape();
    setOrientationLocked(orientationResult === "active");

    await wakeLock.request();
    setSessionActive(true);
  }, [fullscreen, wakeLock]);

  const deactivate = useCallback(async () => {
    writeDockModePreferred(false);
    setPreferred(false);
    setSessionActive(false);

    await wakeLock.release();
    tryUnlockOrientation();
    setOrientationLocked(false);
    await fullscreen.exit();
  }, [fullscreen, wakeLock]);

  const exitFullscreenOnly = useCallback(async () => {
    await fullscreen.exit();
  }, [fullscreen]);

  return {
    preferred,
    active,
    needsUserGesture,
    capabilities,
    activate,
    deactivate,
    exitFullscreenOnly,
  };
}
