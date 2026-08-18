import { DOCK_MODE_PREFERRED_KEY } from "@/pwa/types";

export function readDockModePreferred(): boolean {
  if (typeof localStorage === "undefined") {
    return false;
  }
  try {
    return localStorage.getItem(DOCK_MODE_PREFERRED_KEY) === "true";
  } catch {
    return false;
  }
}

export function writeDockModePreferred(preferred: boolean): void {
  if (typeof localStorage === "undefined") {
    return;
  }
  try {
    if (preferred) {
      localStorage.setItem(DOCK_MODE_PREFERRED_KEY, "true");
    } else {
      localStorage.removeItem(DOCK_MODE_PREFERRED_KEY);
    }
  } catch {
    // ignore quota / private mode
  }
}
