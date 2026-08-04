import styles from "./LikedSongsShortcut.module.css";

export interface LikedSongsShortcutProps {
  name: string;
  trackCount: number;
  selected: boolean;
  onSelect: () => void;
  variant?: "rail" | "chip";
  disabled?: boolean;
  title?: string;
}

export function LikedSongsShortcut({
  name,
  trackCount,
  selected,
  onSelect,
  variant = "chip",
  disabled = false,
  title,
}: LikedSongsShortcutProps) {
  return (
    <button
      type="button"
      className={`${styles.root} ${styles[variant]} ${selected ? styles.selected : ""}`}
      aria-pressed={selected}
      disabled={disabled}
      title={title}
      onClick={onSelect}
      data-testid={variant === "rail" ? "liked-songs-rail" : "liked-songs-shortcut"}
    >
      <span className={styles.heart} aria-hidden="true">
        ♥
      </span>
      <span className={styles.copy}>
        <strong>{name}</strong>
        {variant === "chip" ? <small>{trackCount} canciones</small> : null}
      </span>
    </button>
  );
}
