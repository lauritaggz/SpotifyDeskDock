export type FullscreenStatus = "active" | "inactive" | "unavailable";

export function isFullscreenApiAvailable(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  const doc = document as Document & {
    webkitFullscreenEnabled?: boolean;
  };
  return Boolean(document.fullscreenEnabled || doc.webkitFullscreenEnabled);
}

export function getFullscreenElement(): Element | null {
  const doc = document as Document & {
    webkitFullscreenElement?: Element | null;
  };
  return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

export function getFullscreenStatus(): FullscreenStatus {
  if (!isFullscreenApiAvailable()) {
    return "unavailable";
  }
  return getFullscreenElement() ? "active" : "inactive";
}

export async function requestFullscreen(
  element: Element = document.documentElement,
): Promise<"active" | "unavailable" | "denied"> {
  if (!isFullscreenApiAvailable()) {
    return "unavailable";
  }

  const target = element as Element & {
    requestFullscreen?: () => Promise<void>;
    webkitRequestFullscreen?: () => Promise<void> | void;
  };

  try {
    if (typeof target.requestFullscreen === "function") {
      await target.requestFullscreen();
    } else if (typeof target.webkitRequestFullscreen === "function") {
      await target.webkitRequestFullscreen();
    } else {
      return "unavailable";
    }
    return getFullscreenElement() ? "active" : "denied";
  } catch {
    return "denied";
  }
}

export async function exitFullscreen(): Promise<void> {
  if (!getFullscreenElement()) {
    return;
  }

  const doc = document as Document & {
    webkitExitFullscreen?: () => Promise<void> | void;
  };

  try {
    if (typeof document.exitFullscreen === "function") {
      await document.exitFullscreen();
    } else if (typeof doc.webkitExitFullscreen === "function") {
      await doc.webkitExitFullscreen();
    }
  } catch {
    // Degradación silenciosa.
  }
}
