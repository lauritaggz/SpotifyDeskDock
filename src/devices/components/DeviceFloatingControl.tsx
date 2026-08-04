import { ComputerIcon, SpeakerIcon, TvIcon } from "@/components/icons";
import type { DeviceType } from "@/spotify/types";

import styles from "./DeviceFloatingControl.module.css";

export interface DeviceFloatingControlProps {
  deviceName: string;
  deviceType: DeviceType | null;
  expanded: boolean;
  controlsId: string;
  onToggle: () => void;
  /** Variante compacta (solo icono) o con nombre visible. */
  variant?: "icon" | "inline";
}

function DeviceGlyph({ type }: { type: DeviceType | null }) {
  switch (type) {
    case "speaker":
      return <SpeakerIcon />;
    case "tv":
      return <TvIcon />;
    default:
      return <ComputerIcon />;
  }
}

/** Único acceso principal a dispositivos Spotify Connect. */
export function DeviceFloatingControl({
  deviceName,
  deviceType,
  expanded,
  controlsId,
  onToggle,
  variant = "inline",
}: DeviceFloatingControlProps) {
  return (
    <div
      className={`${styles.wrap} ${variant === "inline" ? styles.inline : ""}`}
      data-testid="device-floating-control"
    >
      <button
        type="button"
        className={styles.button}
        aria-label="Dispositivos"
        aria-expanded={expanded}
        aria-controls={controlsId}
        title={deviceName}
        onClick={onToggle}
        data-testid="device-menu-button"
      >
        <DeviceGlyph type={deviceType} />
        {variant === "inline" ? (
          <span className={styles.name} data-testid="active-device-name">
            {deviceName}
          </span>
        ) : (
          <span className={styles.srOnly}>{deviceName}</span>
        )}
      </button>
    </div>
  );
}
