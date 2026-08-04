import { AdaptivePoller, nextDevicesIntervalMs } from "@/playback/playbackPolling";

export { AdaptivePoller, nextDevicesIntervalMs };

export function createDevicesPoller(
  run: (signal: AbortSignal) => Promise<number>,
  onError?: (error: unknown) => void,
): AdaptivePoller {
  return new AdaptivePoller(run, onError);
}
