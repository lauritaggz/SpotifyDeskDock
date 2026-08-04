import type { ProgressBounds } from "@/player/player.types";
import type { RepeatMode } from "@/spotify/types";

/** Normaliza progreso y duración a valores seguros [0, duration]. */
export function normalizeProgress(
  progressMs: number | null | undefined,
  durationMs: number | null | undefined,
): ProgressBounds {
  const duration = Math.max(0, durationMs ?? 0);
  const rawProgress = Math.max(0, progressMs ?? 0);
  const progress = duration > 0 ? Math.min(rawProgress, duration) : rawProgress;
  const ratio = duration > 0 ? progress / duration : 0;

  return {
    progressMs: progress,
    durationMs: duration,
    ratio,
  };
}

/** Limita volumen al rango 0–100. */
export function clampVolume(volume: number | null | undefined): number {
  if (volume === null || volume === undefined || Number.isNaN(volume)) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round(volume)));
}

/** Ciclo de modos de repetición: off → context → track → off. */
export function nextRepeatMode(current: RepeatMode): RepeatMode {
  switch (current) {
    case "off":
      return "context";
    case "context":
      return "track";
    case "track":
      return "off";
  }
}

export function formatTime(ms: number): string {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function artistNames(
  artists: readonly { name: string }[] | null | undefined,
): string {
  if (!artists || artists.length === 0) {
    return "Artista desconocido";
  }
  return artists.map((a) => a.name).join(", ");
}
