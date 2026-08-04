/**
 * Reloj de progreso local. No usa el timestamp de Spotify como reloj exacto.
 * Pensado para ticks de 250–500 ms (no 60 fps).
 */

export interface ProgressClockSnapshot {
  itemKey: string | null;
  baseProgressMs: number;
  baseReceivedAt: number;
  durationMs: number;
  isPlaying: boolean;
  visible: boolean;
}

export interface ProgressClockInput {
  itemKey: string | null;
  progressMs: number | null;
  durationMs: number;
  isPlaying: boolean;
  visible: boolean;
  now?: number;
}

export class ProgressClock {
  private snapshot: ProgressClockSnapshot = {
    itemKey: null,
    baseProgressMs: 0,
    baseReceivedAt: 0,
    durationMs: 0,
    isPlaying: false,
    visible: true,
  };

  reconcile(input: ProgressClockInput): void {
    const now = input.now ?? performance.now();
    const durationMs = Math.max(0, input.durationMs);
    const progress = Math.min(durationMs, Math.max(0, input.progressMs ?? 0));
    const itemChanged = input.itemKey !== this.snapshot.itemKey;

    this.snapshot = {
      itemKey: input.itemKey,
      baseProgressMs: itemChanged ? progress : progress,
      baseReceivedAt: now,
      durationMs,
      isPlaying: input.isPlaying,
      visible: input.visible,
    };
  }

  setVisible(visible: boolean, now = performance.now()): void {
    if (visible === this.snapshot.visible) {
      return;
    }
    if (!visible && this.snapshot.isPlaying) {
      // Congelar progreso al ocultar.
      const frozen = this.getDisplayProgress(now);
      this.snapshot = {
        ...this.snapshot,
        baseProgressMs: frozen,
        baseReceivedAt: now,
        visible: false,
      };
      return;
    }
    this.snapshot = {
      ...this.snapshot,
      baseReceivedAt: now,
      visible,
    };
  }

  setPlaying(isPlaying: boolean, now = performance.now()): void {
    if (isPlaying === this.snapshot.isPlaying) {
      return;
    }
    const current = this.getDisplayProgress(now);
    this.snapshot = {
      ...this.snapshot,
      baseProgressMs: current,
      baseReceivedAt: now,
      isPlaying,
    };
  }

  getDisplayProgress(now = performance.now()): number {
    const { baseProgressMs, baseReceivedAt, durationMs, isPlaying, visible } =
      this.snapshot;
    if (!isPlaying || !visible) {
      return Math.min(durationMs, Math.max(0, baseProgressMs));
    }
    const elapsed = now - baseReceivedAt;
    return Math.min(durationMs, Math.max(0, baseProgressMs + elapsed));
  }

  getSnapshot(): ProgressClockSnapshot {
    return { ...this.snapshot };
  }
}
