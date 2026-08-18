import type { PwaDisplayMode } from "@/pwa/types";

type NavigatorWithStandalone = Navigator & { standalone?: boolean };

function matchesDisplayMode(query: string): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia(query).matches;
  } catch {
    return false;
  }
}

/** Detecta el modo de presentación actual de la PWA / navegador. */
export function detectDisplayMode(): PwaDisplayMode {
  if (typeof window === "undefined") {
    return "unknown";
  }

  if (matchesDisplayMode("(display-mode: fullscreen)")) {
    return "fullscreen";
  }
  if (matchesDisplayMode("(display-mode: standalone)")) {
    return "standalone";
  }
  if (matchesDisplayMode("(display-mode: minimal-ui)")) {
    return "minimal-ui";
  }

  const nav = navigator as NavigatorWithStandalone;
  if (typeof nav.standalone === "boolean") {
    return nav.standalone ? "standalone" : "browser";
  }

  if (matchesDisplayMode("(display-mode: browser)")) {
    return "browser";
  }

  return "unknown";
}

export function isStandaloneLike(mode: PwaDisplayMode = detectDisplayMode()): boolean {
  return mode === "standalone" || mode === "fullscreen" || mode === "minimal-ui";
}
