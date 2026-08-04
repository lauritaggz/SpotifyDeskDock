import styles from "@/playback/components/PlaybackStates.module.css";

export interface StalePlaybackBadgeProps {
  offline?: boolean;
}

export function StalePlaybackBadge({ offline = false }: StalePlaybackBadgeProps) {
  return (
    <span
      className={styles.badge}
      data-testid="stale-playback-badge"
      title={
        offline
          ? "Sin conexión. Mostrando la última información disponible."
          : "Información desactualizada"
      }
    >
      {offline ? "Sin conexión" : "Información desactualizada"}
    </span>
  );
}
