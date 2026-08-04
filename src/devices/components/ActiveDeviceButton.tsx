import { ComputerIcon, SpeakerIcon, TvIcon } from "@/components/icons";
import type { DeviceType } from "@/spotify/types";

import styles from "./ActiveDeviceButton.module.css";

export interface ActiveDeviceButtonProps {
  deviceName: string;
  deviceType: DeviceType | null;
  expanded: boolean;
  controlsId: string;
  onToggle: () => void;
}

function DeviceGlyph({ type }: { type: DeviceType | null }) {
  switch (type) {
    case "speaker":
      return <SpeakerIcon />;
    case "tv":
      return <TvIcon />;
    case "computer":
    default:
      return <ComputerIcon />;
  }
}

export function ActiveDeviceButton({
  deviceName,
  deviceType,
  expanded,
  controlsId,
  onToggle,
}: ActiveDeviceButtonProps) {
  return (
    <button
      type="button"
      className={styles.button}
      aria-label={`Dispositivo de reproducción actual: ${deviceName}`}
      aria-expanded={expanded}
      aria-controls={controlsId}
      onClick={onToggle}
      data-testid="active-device-button"
    >
      <DeviceGlyph type={deviceType} />
      <span className={styles.name}>{deviceName}</span>
    </button>
  );
}
