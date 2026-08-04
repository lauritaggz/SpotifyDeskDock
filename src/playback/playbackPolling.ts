/** Cadencias e intervalos de polling adaptativo (ms). */

export const PLAYBACK_POLL = {
  playingVisible: 5_000,
  pausedVisible: 12_000,
  noneVisible: 20_000,
  networkBackoff: [5_000, 10_000, 20_000, 60_000] as const,
  maxBackoff: 60_000,
} as const;

export const DEVICES_POLL = {
  visibleClosed: 30_000,
  empty: 20_000,
} as const;

export type PlaybackPollKind = "playing" | "paused" | "none" | "network";

export function nextPlaybackIntervalMs(input: {
  kind: PlaybackPollKind;
  networkFailureCount: number;
}): number {
  if (input.kind === "playing") {
    return PLAYBACK_POLL.playingVisible;
  }
  if (input.kind === "paused") {
    return PLAYBACK_POLL.pausedVisible;
  }
  if (input.kind === "none") {
    return PLAYBACK_POLL.noneVisible;
  }
  const idx = Math.min(
    input.networkFailureCount,
    PLAYBACK_POLL.networkBackoff.length - 1,
  );
  return PLAYBACK_POLL.networkBackoff[idx] ?? PLAYBACK_POLL.maxBackoff;
}

export function nextDevicesIntervalMs(input: {
  empty: boolean;
  popoverOpen: boolean;
}): number {
  if (input.popoverOpen) {
    return 0;
  }
  if (input.empty) {
    return DEVICES_POLL.empty;
  }
  return DEVICES_POLL.visibleClosed;
}

/**
 * Programador con un solo timer en vuelo (setTimeout recursivo).
 */
export class AdaptivePoller {
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;
  private inFlight = false;
  private abortController: AbortController | null = null;
  private readonly run: (signal: AbortSignal) => Promise<number>;
  private readonly onError: ((error: unknown) => void) | undefined;

  constructor(
    run: (signal: AbortSignal) => Promise<number>,
    onError?: (error: unknown) => void,
  ) {
    this.run = run;
    this.onError = onError;
  }

  start(immediate = true): void {
    if (this.disposed) {
      return;
    }
    this.clearTimer();
    if (immediate) {
      void this.tick();
      return;
    }
  }

  schedule(delayMs: number): void {
    if (this.disposed) {
      return;
    }
    this.clearTimer();
    if (delayMs < 0) {
      return;
    }
    this.timerId = setTimeout(() => {
      void this.tick();
    }, delayMs);
  }

  stop(): void {
    this.clearTimer();
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimer();
    this.abortController?.abort();
    this.abortController = null;
  }

  private clearTimer(): void {
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  private async tick(): Promise<void> {
    if (this.disposed || this.inFlight) {
      return;
    }
    this.inFlight = true;
    this.abortController?.abort();
    const controller = new AbortController();
    this.abortController = controller;
    try {
      const nextDelay = await this.run(controller.signal);
      if (!this.disposed && !controller.signal.aborted) {
        this.schedule(nextDelay);
      }
    } catch (error) {
      this.onError?.(error);
    } finally {
      this.inFlight = false;
    }
  }

  get isInFlight(): boolean {
    return this.inFlight;
  }
}
