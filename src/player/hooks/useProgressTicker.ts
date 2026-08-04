import { useEffect, useRef, useState } from "react";

interface UseProgressTickerOptions {
  isPlaying: boolean;
  progressMs: number | null;
  durationMs: number | null;
  enabled: boolean;
  onTick: (nextProgressMs: number) => void;
}

/**
 * Avanza el progreso localmente mientras hay reproducción activa.
 * Se detiene si está pausado, no hay ítem, o la pestaña queda oculta.
 */
export function useProgressTicker({
  isPlaying,
  progressMs,
  durationMs,
  enabled,
  onTick,
}: UseProgressTickerOptions): void {
  const onTickRef = useRef(onTick);
  onTickRef.current = onTick;

  const progressRef = useRef(Math.max(0, progressMs ?? 0));

  useEffect(() => {
    progressRef.current = Math.max(0, progressMs ?? 0);
  }, [progressMs]);

  const [isVisible, setIsVisible] = useState(
    typeof document === "undefined" ? true : document.visibilityState === "visible",
  );

  useEffect(() => {
    const handleVisibility = () => {
      setIsVisible(document.visibilityState === "visible");
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  useEffect(() => {
    if (!enabled || !isPlaying || !isVisible) {
      return;
    }

    const duration = durationMs ?? Number.POSITIVE_INFINITY;
    let last = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const delta = now - last;
      last = now;
      progressRef.current = Math.min(duration, progressRef.current + delta);
      onTickRef.current(Math.floor(progressRef.current));
      if (progressRef.current < duration) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [enabled, isPlaying, isVisible, durationMs]);
}

/** Utilidad pura para pruebas: calcula el siguiente progreso tras un delta. */
export function advanceProgress(
  progressMs: number,
  deltaMs: number,
  durationMs: number | null,
  options: { isPlaying: boolean; isVisible: boolean; hasItem: boolean },
): number {
  if (!options.isPlaying || !options.isVisible || !options.hasItem) {
    return progressMs;
  }
  const next = progressMs + deltaMs;
  if (durationMs === null) {
    return Math.max(0, next);
  }
  return Math.min(durationMs, Math.max(0, next));
}
