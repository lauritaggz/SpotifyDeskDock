import styles from "./AlbumArtworkCard.module.css";

export interface AlbumArtworkCardProps {
  src: string | null;
  title: string | null;
  subtitle: string | null;
  albumLabel: string | null;
  /** Mock usa cover; Spotify real usa contain (sin recorte). */
  imageFit?: "contain" | "cover";
}

export function AlbumArtworkCard({
  src,
  title,
  subtitle,
  albumLabel,
  imageFit = "contain",
}: AlbumArtworkCardProps) {
  const heading = albumLabel ?? title ?? "Sin título";
  const artist = subtitle ?? "Artista desconocido";

  return (
    <article className={styles.card} aria-label="Carátula" data-testid="artwork-card">
      <div className={styles.media}>
        {src ? (
          <img
            className={`${styles.image} ${imageFit === "cover" ? styles.imageCover : ""}`}
            src={src}
            alt={title ? `Carátula de ${title}` : "Carátula de la reproducción"}
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className={styles.placeholder} aria-hidden="true">
            <span>DD</span>
          </div>
        )}
      </div>
      <div className={styles.meta}>
        <h2 className={styles.album} title={heading ?? undefined}>
          {heading}
        </h2>
        <p className={styles.artist} title={artist}>
          {artist}
        </p>
      </div>
    </article>
  );
}
