import { formatTime, normalizeProgress } from "@/player/playbackUtils";

import styles from "./PlaybackProgress.module.css";

export interface PlaybackProgressProps {
  progressMs: number | null;
  durationMs: number | null;
  disabled?: boolean;
  pending?: boolean;
  disabledReason?: string;
  onSeek: (progressMs: number) => void;
  onSeekStart?: (progressMs: number) => void;
  onSeekChange?: (progressMs: number) => void;
}

export function PlaybackProgress({
  progressMs,
  durationMs,
  disabled = false,
  pending = false,
  disabledReason,
  onSeek,
  onSeekStart,
  onSeekChange,
}: PlaybackProgressProps) {
  const bounds = normalizeProgress(progressMs, durationMs);
  const max = Math.max(bounds.durationMs, 1);
  const ratio = bounds.ratio * 100;
  const blocked = disabled || bounds.durationMs <= 0 || pending;

  return (
    <div className={styles.timeline}>
      <span aria-hidden="true">{formatTime(bounds.progressMs)}</span>
      <input
        id="playback-progress"
        className={styles.range}
        type="range"
        min={0}
        max={max}
        step={1000}
        value={bounds.progressMs}
        disabled={blocked}
        title={disabledReason}
        aria-busy={pending || undefined}
        aria-label="Progreso de reproducción"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={bounds.progressMs}
        aria-valuetext={`${formatTime(bounds.progressMs)} de ${formatTime(bounds.durationMs)}`}
        style={{ ["--value" as string]: `${ratio}%` }}
        onPointerDown={() => onSeekStart?.(bounds.progressMs)}
        onInput={(event) => {
          const value = Number((event.target as HTMLInputElement).value);
          onSeekChange?.(value);
        }}
        onChange={(event) => onSeek(Number(event.target.value))}
        data-testid="playback-progress"
      />
      <span aria-hidden="true">{formatTime(bounds.durationMs)}</span>
    </div>
  );
}
