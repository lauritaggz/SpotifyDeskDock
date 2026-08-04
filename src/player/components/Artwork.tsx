import styles from "./Artwork.module.css";

export interface ArtworkProps {
  src: string | null;
  title: string | null;
}

export function Artwork({ src, title }: ArtworkProps) {
  if (!src) {
    return (
      <div className={styles.fallback} aria-hidden="true">
        <span>SDD</span>
      </div>
    );
  }

  return (
    <img
      className={styles.image}
      src={src}
      alt={title ? `Carátula de ${title}` : "Carátula de la reproducción"}
      width={220}
      height={220}
    />
  );
}
