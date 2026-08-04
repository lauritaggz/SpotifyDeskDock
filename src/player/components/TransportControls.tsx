import { IconButton } from "@/components/IconButton/IconButton";
import {
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  RepeatIcon,
  ShuffleIcon,
} from "@/components/icons";
import type { RepeatMode } from "@/spotify/types";

import styles from "./TransportControls.module.css";

export interface TransportControlsProps {
  isPlaying: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  disabled?: boolean;
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
}

function repeatLabel(repeat: RepeatMode): string {
  switch (repeat) {
    case "off":
      return "Repetición desactivada";
    case "context":
      return "Repetir contexto";
    case "track":
      return "Repetir pista";
  }
}

export function TransportControls({
  isPlaying,
  shuffle,
  repeat,
  disabled = false,
  onTogglePlay,
  onPrevious,
  onNext,
  onToggleShuffle,
  onCycleRepeat,
}: TransportControlsProps) {
  return (
    <div className={styles.row} role="group" aria-label="Controles de reproducción">
      <IconButton
        label={shuffle ? "Desactivar aleatorio" : "Activar aleatorio"}
        pressed={shuffle}
        disabled={disabled}
        onClick={onToggleShuffle}
      >
        <ShuffleIcon />
      </IconButton>

      <IconButton label="Anterior" disabled={disabled} onClick={onPrevious}>
        <PrevIcon />
      </IconButton>

      <IconButton
        label={isPlaying ? "Pausar" : "Reproducir"}
        dominant
        size="lg"
        disabled={disabled}
        onClick={onTogglePlay}
        data-testid="play-pause-button"
      >
        {isPlaying ? <PauseIcon /> : <PlayIcon />}
      </IconButton>

      <IconButton label="Siguiente" disabled={disabled} onClick={onNext}>
        <NextIcon />
      </IconButton>

      <IconButton
        label={repeatLabel(repeat)}
        pressed={repeat !== "off"}
        disabled={disabled}
        onClick={onCycleRepeat}
      >
        <RepeatIcon />
      </IconButton>
    </div>
  );
}
