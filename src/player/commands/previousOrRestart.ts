/** Umbral para reiniciar la pista en lugar de saltar a la anterior. */
export const RESTART_THRESHOLD_MS = 3000;

export type PreviousIntent = "seek-zero" | "previous" | "queue-previous" | "none";

/**
 * Decide la acción de Previous inteligente (comportamiento de reproductor convencional).
 */
export function resolvePreviousIntent(input: {
  progressMs: number;
  canSeek: boolean;
  canSkipPrevious: boolean;
  hasContent: boolean;
  seekInFlight: boolean;
}): PreviousIntent {
  const { progressMs, canSeek, canSkipPrevious, hasContent, seekInFlight } = input;
  if (!canSeek && !canSkipPrevious) {
    return "none";
  }
  if (hasContent && progressMs > RESTART_THRESHOLD_MS && canSeek) {
    if (seekInFlight) {
      return canSkipPrevious ? "queue-previous" : "none";
    }
    return "seek-zero";
  }
  return canSkipPrevious ? "previous" : "none";
}
