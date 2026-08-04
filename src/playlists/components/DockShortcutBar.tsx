import { LikedSongsShortcut } from "@/playlists/components/LikedSongsShortcut";
import { PlaylistCarousel } from "@/playlists/components/PlaylistCarousel";
import type { DockShortcut } from "@/playlists/playlist.types";

import styles from "./DockShortcutBar.module.css";

export interface DockShortcutBarProps {
  liked: Extract<DockShortcut, { type: "liked-songs" }>;
  playlists: Extract<DockShortcut, { type: "playlist" }>[];
  selectedId: string | null;
  onSelectLiked: () => void;
  onSelectPlaylist: (playlistId: string) => void;
  writeDisabled?: boolean;
}

export function DockShortcutBar({
  liked,
  playlists,
  selectedId,
  onSelectLiked,
  onSelectPlaylist,
  writeDisabled = false,
}: DockShortcutBarProps) {
  return (
    <footer className={styles.strip} aria-label="Playlists autorizadas en el dock">
      <div className={styles.likedSlot}>
        <LikedSongsShortcut
          name={liked.name}
          trackCount={writeDisabled ? 0 : liked.trackCount}
          selected={selectedId === liked.id}
          onSelect={onSelectLiked}
          variant="chip"
          disabled={writeDisabled}
          {...(writeDisabled
            ? { title: "Control real disponible en el próximo sprint" }
            : {})}
        />
      </div>
      <PlaylistCarousel
        playlists={playlists}
        selectedId={selectedId}
        onSelect={onSelectPlaylist}
      />
    </footer>
  );
}
