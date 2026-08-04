import styles from "@/playback/components/PlaybackStates.module.css";

export function NoActivePlayback() {
  return (
    <div className={styles.block} data-testid="no-active-playback">
      <p className={styles.title}>Nada reproduciéndose</p>
      <p className={styles.copy}>Inicia música o un episodio desde Spotify.</p>
    </div>
  );
}
