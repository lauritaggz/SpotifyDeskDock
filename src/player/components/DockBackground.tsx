import type { CSSProperties } from "react";

import styles from "./DockBackground.module.css";

export interface DockBackgroundProps {
  artworkUrl: string | null;
  /**
   * `blur` / `ambient` — capa ambiental con carátula difuminada + tintes.
   * La carátula foreground permanece intacta en ArtworkHero.
   */
  variant?: "blur" | "abstract" | "ambient";
  /** Semilla opcional para variar los tintes. */
  seed?: string | null;
}

function hashHue(seed: string | null | undefined): number {
  if (!seed) {
    return 210;
  }
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 31 + seed.charCodeAt(i)) % 360;
  }
  return h;
}

function artChannels(seed: string | null | undefined): {
  primary: string;
  secondary: string;
  accent: string;
} {
  const h = hashHue(seed);
  return {
    primary: `${Math.round(40 + (h % 80))} ${Math.round(50 + ((h * 3) % 70))} ${Math.round(90 + ((h * 5) % 100))}`,
    secondary: `${Math.round(20 + ((h * 2) % 60))} ${Math.round(80 + ((h * 7) % 90))} ${Math.round(100 + ((h * 11) % 80))}`,
    accent: `${Math.round(60 + ((h * 13) % 100))} ${Math.round(40 + ((h * 17) % 60))} ${Math.round(70 + ((h * 19) % 90))}`,
  };
}

export function DockBackground({
  artworkUrl,
  variant: _variant = "blur",
  seed = null,
}: DockBackgroundProps) {
  void _variant;
  const channels = artChannels(seed ?? artworkUrl);
  const useArtwork = Boolean(artworkUrl);
  const tintStyle = {
    ["--art-primary" as string]: channels.primary,
    ["--art-secondary" as string]: channels.secondary,
    ["--art-accent" as string]: channels.accent,
  } as CSSProperties;

  return (
    <div
      className={styles.root}
      aria-hidden="true"
      data-testid="dock-background"
      style={tintStyle}
    >
      {useArtwork ? (
        <div
          className={styles.ambientArtwork}
          data-testid="ambient-artwork"
          style={{ backgroundImage: `url(${artworkUrl})` }}
        />
      ) : (
        <div className={`${styles.fallback} ${styles.ambient}`} />
      )}
      <div className={styles.ambientOverlay} />
      <div className={styles.ambientVignette} />
    </div>
  );
}
