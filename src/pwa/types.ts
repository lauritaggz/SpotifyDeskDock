export type PwaDisplayMode =
  "browser" | "standalone" | "fullscreen" | "minimal-ui" | "unknown";

export type PwaInstallState =
  | "unsupported"
  | "installable"
  | "installed"
  | "ios-manual"
  | "desktop-manual"
  | "unavailable";

export type CapabilityStatus = "active" | "inactive" | "unavailable" | "preferred";

export type OrientationStatus = "active" | "preferred" | "unsupported";

export interface DockModeCapabilities {
  fullscreen: CapabilityStatus;
  orientation: OrientationStatus;
  wakeLock: CapabilityStatus;
}

export const DOCK_MODE_PREFERRED_KEY = "desk-dock.pwa.dockModePreferred";
