import type { WakeLockStatus } from "@/pwa/wakeLock";

/**
 * Registro ligero del wake lock activo para Diagnostics.
 * El controlador real vive en ScreenWakeLockController / useScreenWakeLock.
 */
let activeStatus: WakeLockStatus = "inactive";

export function setActiveWakeLockStatus(status: WakeLockStatus): void {
  activeStatus = status;
}

export function getActiveWakeLockStatus(): WakeLockStatus {
  if (typeof navigator === "undefined") {
    return "inactive";
  }
  // Si la API no existe, reportar unsupported vía status del registry o check.
  return activeStatus;
}

export function resetWakeLockRegistryForTests(): void {
  activeStatus = "inactive";
}
