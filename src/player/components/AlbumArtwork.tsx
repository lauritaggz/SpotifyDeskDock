import styles from "./AlbumArtwork.module.css";

export interface AlbumArtworkProps {
  src: string | null;
  title: string | null;
  subtitle: string | null;
}

export function AlbumArtwork({ src, title, subtitle }: AlbumArtworkProps) {
  if (src) {
    return (
      <div className={styles.frame}>
        <img
          className={styles.image}
          src={src}
          alt={title ? `Carátula de ${title}` : "Carátula de la reproducción"}
        />
      </div>
    );
  }

  return (
    <div
      className={styles.frame}
      aria-label={title ? `Carátula de ${title}` : "Carátula"}
    >
      <div className={styles.placeholder} aria-hidden="true">
        <div className={styles.forest} />
        <div className={styles.lake} />
        <div className={styles.copy}>
          <strong>{title ?? "Desk Dock"}</strong>
          <small>{subtitle ?? "sin carátula"}</small>
        </div>
      </div>
    </div>
  );
}
