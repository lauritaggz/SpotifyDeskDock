import { setActiveWakeLockStatus } from "@/pwa/wakeLockRegistry";

export type WakeLockStatus = "active" | "inactive" | "unsupported";

type WakeLockSentinelLike = {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: "release", listener: () => void) => void;
  removeEventListener: (type: "release", listener: () => void) => void;
};

type WakeLockNavigator = Navigator & {
  wakeLock?: {
    request: (type: "screen") => Promise<WakeLockSentinelLike>;
  };
};

export function isWakeLockSupported(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  const nav = navigator as WakeLockNavigator;
  return typeof nav.wakeLock?.request === "function";
}

export class ScreenWakeLockController {
  private sentinel: WakeLockSentinelLike | null = null;
  private onChange: ((status: WakeLockStatus) => void) | null = null;
  private requesting = false;

  constructor(onChange?: (status: WakeLockStatus) => void) {
    this.onChange = onChange ?? null;
  }

  getStatus(): WakeLockStatus {
    if (!isWakeLockSupported()) {
      return "unsupported";
    }
    return this.sentinel && !this.sentinel.released ? "active" : "inactive";
  }

  setOnChange(onChange: (status: WakeLockStatus) => void): void {
    this.onChange = onChange;
  }

  private emit(): void {
    const status = this.getStatus();
    setActiveWakeLockStatus(status);
    this.onChange?.(status);
  }

  private handleRelease = (): void => {
    this.sentinel = null;
    this.emit();
  };

  async request(): Promise<WakeLockStatus> {
    if (!isWakeLockSupported()) {
      return "unsupported";
    }
    if (this.requesting) {
      return this.getStatus();
    }
    if (this.sentinel && !this.sentinel.released) {
      return "active";
    }

    this.requesting = true;
    try {
      const nav = navigator as WakeLockNavigator;
      const next = await nav.wakeLock!.request("screen");
      this.sentinel = next;
      next.addEventListener("release", this.handleRelease);
      this.emit();
      return "active";
    } catch {
      this.sentinel = null;
      this.emit();
      return "inactive";
    } finally {
      this.requesting = false;
    }
  }

  async release(): Promise<void> {
    const current = this.sentinel;
    this.sentinel = null;
    if (!current || current.released) {
      this.emit();
      return;
    }
    try {
      current.removeEventListener("release", this.handleRelease);
      await current.release();
    } catch {
      // ignore
    }
    this.emit();
  }
}
