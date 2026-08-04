import styles from "@/playback/components/PlaybackStates.module.css";

export interface PlaybackErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export function PlaybackErrorState({ message, onRetry }: PlaybackErrorStateProps) {
  return (
    <div className={styles.block} data-testid="playback-error">
      <p className={styles.title}>No se pudo leer la reproducción</p>
      <p className={styles.copy}>{message}</p>
      {onRetry ? (
        <button
          type="button"
          className={styles.retry}
          onClick={onRetry}
          data-testid="playback-retry"
        >
          Reintentar
        </button>
      ) : null}
    </div>
  );
}
