import type {
  PlayerCommandError,
  PlayerCommandType,
} from "@/player/commands/command.types";

const DEBOUNCE_MS = 120;

export interface QueuedCommand {
  id: number;
  type: PlayerCommandType;
  coalesceKey?: string;
  execute: (signal: AbortSignal) => Promise<void>;
  resolve: () => void;
  reject: (error: unknown) => void;
}

/**
 * Cola serializada de comandos Player.
 * Coalesce seek/volume; evita doble tap; una operación crítica en vuelo.
 */
export class PlayerCommandQueue {
  private queue: QueuedCommand[] = [];
  private inFlight: QueuedCommand | null = null;
  private disposed = false;
  private nextId = 1;
  private lastTypeAt = new Map<PlayerCommandType, number>();
  private abortController: AbortController | null = null;

  get length(): number {
    return this.queue.length + (this.inFlight ? 1 : 0);
  }

  get pendingTypes(): PlayerCommandType[] {
    const types = this.queue.map((item) => item.type);
    if (this.inFlight) {
      types.unshift(this.inFlight.type);
    }
    return types;
  }

  get isBusy(): boolean {
    return this.inFlight !== null || this.queue.length > 0;
  }

  enqueue(input: {
    type: PlayerCommandType;
    coalesceKey?: string;
    execute: (signal: AbortSignal) => Promise<void>;
    debounceMs?: number;
  }): Promise<void> {
    if (this.disposed) {
      return Promise.reject(new Error("command queue disposed"));
    }

    const now = Date.now();
    const debounce = input.debounceMs ?? DEBOUNCE_MS;
    const last = this.lastTypeAt.get(input.type) ?? 0;
    if (
      !input.coalesceKey &&
      (input.type === "resume" ||
        input.type === "pause" ||
        input.type === "shuffle" ||
        input.type === "repeat" ||
        input.type === "transfer") &&
      now - last < debounce
    ) {
      return Promise.resolve();
    }

    // next/previous: bloqueo mientras el mismo tipo está en vuelo o en cola
    if (
      (input.type === "next" || input.type === "previous") &&
      (this.inFlight?.type === input.type ||
        this.queue.some((item) => item.type === input.type))
    ) {
      return Promise.resolve();
    }

    return new Promise<void>((resolve, reject) => {
      if (input.coalesceKey) {
        const superseded = this.queue.filter(
          (item) => item.coalesceKey === input.coalesceKey,
        );
        this.queue = this.queue.filter((item) => item.coalesceKey !== input.coalesceKey);
        for (const item of superseded) {
          item.resolve();
        }
      }

      const command: QueuedCommand = {
        id: this.nextId++,
        type: input.type,
        execute: input.execute,
        resolve,
        reject,
      };
      if (input.coalesceKey) {
        command.coalesceKey = input.coalesceKey;
      }

      this.queue.push(command);
      this.lastTypeAt.set(input.type, now);
      void this.pump();
    });
  }

  dispose(): void {
    this.disposed = true;
    this.abortController?.abort();
    const leftover = [...this.queue];
    this.queue = [];
    for (const item of leftover) {
      item.reject(new Error("aborted"));
    }
  }

  private async pump(): Promise<void> {
    if (this.disposed || this.inFlight || this.queue.length === 0) {
      return;
    }

    const next = this.queue.shift()!;
    this.inFlight = next;
    this.abortController = new AbortController();
    try {
      await next.execute(this.abortController.signal);
      next.resolve();
    } catch (error) {
      next.reject(error);
    } finally {
      this.inFlight = null;
      this.abortController = null;
      void this.pump();
    }
  }
}

export function isCommandError(error: unknown): error is PlayerCommandError {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    "command" in error &&
    "userMessage" in error
  );
}
