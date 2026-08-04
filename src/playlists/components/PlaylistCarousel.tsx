import {
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useRef,
  type WheelEvent as ReactWheelEvent,
} from "react";

import type { DockShortcut } from "@/playlists/playlist.types";

import styles from "./PlaylistCarousel.module.css";

type PlaylistShortcut = Extract<DockShortcut, { type: "playlist" }>;

export interface PlaylistCarouselProps {
  playlists: PlaylistShortcut[];
  selectedId: string | null;
  onSelect: (playlistId: string) => void;
}

export function PlaylistCarousel({
  playlists,
  selectedId,
  onSelect,
}: PlaylistCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) {
      return;
    }

    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) {
        return;
      }
      if (event.shiftKey || Math.abs(event.deltaY) > 0) {
        if (event.shiftKey || node.scrollWidth > node.clientWidth) {
          event.preventDefault();
          node.scrollLeft += event.deltaY;
        }
      }
    };

    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, []);

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const node = scrollerRef.current;
    if (!node) {
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      node.scrollBy({ left: 170, behavior: "smooth" });
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      node.scrollBy({ left: -170, behavior: "smooth" });
    }
  };

  const onReactWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    // Handled natively for preventDefault; keep React handler for typing.
    void event;
  };

  return (
    <div className={styles.wrap}>
      <div
        ref={scrollerRef}
        className={styles.scroll}
        role="listbox"
        aria-label="Playlists del dock"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onWheel={onReactWheel}
        data-testid="playlist-carousel"
      >
        {playlists.map((playlist) => {
          const selected = selectedId === playlist.id;
          return (
            <button
              key={playlist.id}
              type="button"
              role="option"
              aria-selected={selected}
              className={`${styles.card} ${selected ? styles.active : ""}`}
              onClick={() => onSelect(playlist.id)}
              data-testid={`playlist-${playlist.id}`}
            >
              <span
                className={styles.thumb}
                style={{ background: playlist.thumbGradient }}
                aria-hidden="true"
              />
              <span>
                <strong>{playlist.name}</strong>
                <small>Playlist · {playlist.trackCount} canciones</small>
              </span>
            </button>
          );
        })}
      </div>
      <div className={styles.hint} aria-hidden="true">
        ›
      </div>
    </div>
  );
}
