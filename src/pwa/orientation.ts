import type { OrientationStatus } from "@/pwa/types";

type OrientationLockTypeLike = "landscape" | "portrait" | "any";

type ScreenOrientationLike = {
  type?: string;
  lock?: (orientation: OrientationLockTypeLike) => Promise<void>;
  unlock?: () => void;
};

export function isOrientationLockSupported(): boolean {
  if (typeof screen === "undefined") {
    return false;
  }
  const orientation = (screen as Screen & { orientation?: ScreenOrientationLike })
    .orientation;
  return Boolean(orientation && typeof orientation.lock === "function");
}

export function getOrientationStatus(lockedLandscape: boolean): OrientationStatus {
  if (!isOrientationLockSupported()) {
    return "unsupported";
  }
  return lockedLandscape ? "active" : "preferred";
}

/** Intenta landscape; cualquier rechazo se degrada en silencio. */
export async function tryLockLandscape(): Promise<
  "active" | "preferred" | "unsupported"
> {
  if (!isOrientationLockSupported()) {
    return "unsupported";
  }

  const orientation = (screen as Screen & { orientation?: ScreenOrientationLike })
    .orientation;
  try {
    await orientation!.lock!("landscape");
    return "active";
  } catch {
    return "preferred";
  }
}

export function tryUnlockOrientation(): void {
  if (!isOrientationLockSupported()) {
    return;
  }
  const orientation = (screen as Screen & { orientation?: ScreenOrientationLike })
    .orientation;
  try {
    orientation?.unlock?.();
  } catch {
    // Degradación silenciosa.
  }
}
