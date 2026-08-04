import type { QuickPlaylist } from "@/spotify/types";

import styles from "./QuickPlaylists.module.css";

export interface QuickPlaylistsProps {
  playlists: QuickPlaylist[];
  selectedId: string | null;
  onSelect: (playlistId: string) => void;
}

export function QuickPlaylists({ playlists, selectedId, onSelect }: QuickPlaylistsProps) {
  const ordered = [...playlists].sort((a, b) => a.order - b.order).slice(0, 4);

  return (
    <section className={styles.section} aria-label="Playlists rápidas">
      <ul className={styles.row}>
        {ordered.map((playlist) => (
          <li key={playlist.id} className={styles.item}>
            <button
              type="button"
              className={`${styles.card} ${selectedId === playlist.id ? styles.selected : ""}`}
              onClick={() => onSelect(playlist.id)}
              aria-pressed={selectedId === playlist.id}
              data-testid={`playlist-${playlist.id}`}
            >
              <span
                className={styles.swatch}
                style={
                  playlist.imageUrl
                    ? { backgroundImage: `url(${playlist.imageUrl})` }
                    : undefined
                }
                aria-hidden="true"
              />
              <span className={styles.name}>{playlist.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
