import {
  MicIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  RepeatIcon,
  ShuffleIcon,
} from "@/components/icons";
import type { RepeatMode } from "@/spotify/types";

import styles from "./PlaybackControls.module.css";

export interface PlaybackControlsProps {
  isPlaying: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  disabled?: boolean;
  writeDisabled?: boolean;
  pendingTypes?: ReadonlySet<string>;
  canPlayPause?: boolean;
  canSkipNext?: boolean;
  canSkipPrevious?: boolean;
  canShuffle?: boolean;
  canRepeat?: boolean;
  playPauseReason?: string;
  skipReason?: string;
  shuffleReason?: string;
  repeatReason?: string;
  previousAriaLabel?: string;
  hideVoice?: boolean;
  voiceSupported: boolean;
  voiceListening?: boolean;
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onVoiceSearch: () => void;
}

function repeatLabel(repeat: RepeatMode): string {
  switch (repeat) {
    case "off":
      return "Repetición desactivada";
    case "context":
      return "Repetir contexto";
    case "track":
      return "Repetir canción";
  }
}

const WRITE_HINT = "Disponible solo con Spotify conectado";

export function PlaybackControls({
  isPlaying,
  shuffle,
  repeat,
  disabled = false,
  writeDisabled = false,
  pendingTypes,
  canPlayPause = true,
  canSkipNext = true,
  canSkipPrevious = true,
  canShuffle = true,
  canRepeat = true,
  playPauseReason,
  skipReason,
  shuffleReason,
  repeatReason,
  previousAriaLabel,
  hideVoice = false,
  voiceSupported,
  voiceListening = false,
  onTogglePlay,
  onPrevious,
  onNext,
  onToggleShuffle,
  onCycleRepeat,
  onVoiceSearch,
}: PlaybackControlsProps) {
  const writeTitle = writeDisabled ? WRITE_HINT : undefined;
  const playPending = pendingTypes?.has("resume") || pendingTypes?.has("pause") || false;
  const nextPending = pendingTypes?.has("next") || false;
  const prevPending = pendingTypes?.has("previous") || false;
  const shufflePending = pendingTypes?.has("shuffle") || false;
  const repeatPending = pendingTypes?.has("repeat") || false;

  return (
    <div
      className={`${styles.controls} ${hideVoice ? "" : styles.controlsWithVoice}`}
      role="group"
      aria-label="Controles de reproducción"
      aria-busy={playPending || nextPending || prevPending || undefined}
    >
      <button
        type="button"
        className={`${styles.control} ${shuffle ? styles.active : ""}`}
        aria-label={shuffle ? "Desactivar aleatorio" : "Activar aleatorio"}
        aria-pressed={shuffle}
        aria-busy={shufflePending || undefined}
        title={writeTitle ?? shuffleReason}
        disabled={disabled || writeDisabled || !canShuffle || shufflePending}
        onClick={onToggleShuffle}
        data-testid="shuffle-button"
      >
        <ShuffleIcon />
      </button>

      <button
        type="button"
        className={styles.control}
        aria-label={previousAriaLabel ?? "Canción anterior"}
        aria-busy={prevPending || undefined}
        title={writeTitle ?? skipReason}
        disabled={disabled || writeDisabled || !canSkipPrevious || prevPending}
        onClick={onPrevious}
        data-testid="previous-button"
      >
        <PrevIcon />
      </button>

      <button
        type="button"
        className={`${styles.control} ${styles.play}`}
        aria-label={isPlaying ? "Pausar" : "Reproducir"}
        aria-pressed={isPlaying}
        aria-busy={playPending || undefined}
        title={writeTitle ?? playPauseReason}
        disabled={disabled || writeDisabled || !canPlayPause || playPending}
        onClick={onTogglePlay}
        data-testid="play-pause-button"
      >
        {isPlaying ? <PauseIcon /> : <PlayIcon />}
      </button>

      <button
        type="button"
        className={styles.control}
        aria-label="Canción siguiente"
        aria-busy={nextPending || undefined}
        title={writeTitle ?? skipReason}
        disabled={disabled || writeDisabled || !canSkipNext || nextPending}
        onClick={onNext}
        data-testid="next-button"
      >
        <NextIcon />
      </button>

      <button
        type="button"
        className={`${styles.control} ${repeat !== "off" ? styles.active : ""}`}
        aria-label={repeatLabel(repeat)}
        aria-pressed={repeat !== "off"}
        aria-busy={repeatPending || undefined}
        title={writeTitle ?? repeatReason}
        disabled={disabled || writeDisabled || !canRepeat || repeatPending}
        onClick={onCycleRepeat}
        data-testid="repeat-button"
      >
        <RepeatIcon />
      </button>

      {!hideVoice ? (
        <button
          type="button"
          className={`${styles.control} ${styles.voice} ${voiceListening ? styles.listening : ""}`}
          aria-label={
            writeDisabled
              ? WRITE_HINT
              : voiceSupported
                ? "Buscar canción por voz"
                : "Búsqueda por voz no disponible en este dispositivo"
          }
          title={
            writeDisabled
              ? WRITE_HINT
              : voiceSupported
                ? "Buscar por voz"
                : "La búsqueda por voz no está disponible"
          }
          disabled={!voiceSupported || writeDisabled}
          aria-disabled={!voiceSupported || writeDisabled}
          onClick={onVoiceSearch}
          data-testid="voice-search-button"
        >
          <MicIcon />
        </button>
      ) : null}
    </div>
  );
}
