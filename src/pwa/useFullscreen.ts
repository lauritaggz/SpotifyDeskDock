import { useCallback, useEffect, useState } from "react";

import {
  exitFullscreen,
  type FullscreenStatus,
  getFullscreenStatus,
  requestFullscreen,
} from "@/pwa/fullscreen";

export interface FullscreenApi {
  status: FullscreenStatus;
  enter: (element?: Element) => Promise<"active" | "unavailable" | "denied">;
  exit: () => Promise<void>;
}

export function useFullscreen(): FullscreenApi {
  const [status, setStatus] = useState<FullscreenStatus>(() => getFullscreenStatus());

  useEffect(() => {
    const refresh = () => setStatus(getFullscreenStatus());
    refresh();

    document.addEventListener("fullscreenchange", refresh);
    document.addEventListener("fullscreenerror", refresh);
    // Safari legacy
    document.addEventListener("webkitfullscreenchange", refresh as EventListener);

    return () => {
      document.removeEventListener("fullscreenchange", refresh);
      document.removeEventListener("fullscreenerror", refresh);
      document.removeEventListener("webkitfullscreenchange", refresh as EventListener);
    };
  }, []);

  const enter = useCallback(async (element?: Element) => {
    const result = await requestFullscreen(element);
    setStatus(getFullscreenStatus());
    return result;
  }, []);

  const exit = useCallback(async () => {
    await exitFullscreen();
    setStatus(getFullscreenStatus());
  }, []);

  return { status, enter, exit };
}
