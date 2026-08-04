import { Slider } from "@/components/Slider/Slider";
import { formatTime, normalizeProgress } from "@/player/playbackUtils";

import styles from "./ProgressBar.module.css";

export interface ProgressBarProps {
  progressMs: number | null;
  durationMs: number | null;
  disabled?: boolean;
  onSeek: (progressMs: number) => void;
}

export function ProgressBar({
  progressMs,
  durationMs,
  disabled = false,
  onSeek,
}: ProgressBarProps) {
  const bounds = normalizeProgress(progressMs, durationMs);

  return (
    <div className={styles.wrap}>
      <Slider
        id="playback-progress"
        label="Progreso"
        min={0}
        max={Math.max(bounds.durationMs, 1)}
        step={1000}
        value={bounds.progressMs}
        disabled={disabled || bounds.durationMs <= 0}
        onChange={onSeek}
        valueText={`${formatTime(bounds.progressMs)} de ${formatTime(bounds.durationMs)}`}
      />
      <div className={styles.times} aria-hidden="true">
        <span>{formatTime(bounds.progressMs)}</span>
        <span>{formatTime(bounds.durationMs)}</span>
      </div>
    </div>
  );
}
