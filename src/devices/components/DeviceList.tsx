import { clampVolume } from "@/player/playbackUtils";
import type { SpotifyDevice } from "@/spotify/types";

import styles from "./DeviceList.module.css";

export interface DeviceListProps {
  devices: SpotifyDevice[];
  onSelect: (deviceId: string | null) => void;
}

export function DeviceList({ devices, onSelect }: DeviceListProps) {
  if (devices.length === 0) {
    return (
      <p className={styles.empty} role="status">
        No hay dispositivos disponibles.
      </p>
    );
  }

  return (
    <ul className={styles.list} aria-label="Dispositivos disponibles">
      {devices.map((device, index) => {
        const key = device.id ?? `device-${index}`;
        const volume = clampVolume(device.volumePercent);
        return (
          <li key={key}>
            <button
              type="button"
              className={`${styles.item} ${device.isActive ? styles.active : ""}`}
              aria-pressed={device.isActive}
              aria-label={`${device.name}${device.isRestricted ? ", restringido" : ""}`}
              disabled={device.isRestricted}
              onClick={() => onSelect(device.id)}
              data-testid={`device-${device.id ?? index}`}
            >
              <span className={styles.name}>{device.name}</span>
              <span className={styles.meta}>
                {device.type}
                {device.isRestricted ? " · restringido" : ""}
                {device.supportsVolume ? ` · ${volume}%` : ""}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
