import { useCallback, useEffect, useRef, useState } from "react";

import {
  isWakeLockSupported,
  ScreenWakeLockController,
  type WakeLockStatus,
} from "@/pwa/wakeLock";

export interface ScreenWakeLockApi {
  status: WakeLockStatus;
  supported: boolean;
  request: () => Promise<WakeLockStatus>;
  release: () => Promise<void>;
}

export function useScreenWakeLock(options?: {
  /** Si true, reacquire cuando la pestaña vuelve a visible. */
  reacquireWhenVisible?: boolean;
}): ScreenWakeLockApi {
  const controllerRef = useRef<ScreenWakeLockController | null>(null);
  const preferredActiveRef = useRef(false);
  const [status, setStatus] = useState<WakeLockStatus>(() =>
    isWakeLockSupported() ? "inactive" : "unsupported",
  );

  if (!controllerRef.current) {
    controllerRef.current = new ScreenWakeLockController(setStatus);
  }

  useEffect(() => {
    const controller = controllerRef.current!;
    controller.setOnChange(setStatus);
  }, []);

  const request = useCallback(async () => {
    preferredActiveRef.current = true;
    return controllerRef.current!.request();
  }, []);

  const release = useCallback(async () => {
    preferredActiveRef.current = false;
    await controllerRef.current!.release();
  }, []);

  useEffect(() => {
    if (!options?.reacquireWhenVisible) {
      return;
    }

    const onVisibility = () => {
      if (document.visibilityState !== "visible") {
        return;
      }
      if (!preferredActiveRef.current) {
        return;
      }
      void controllerRef.current?.request();
    };

    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [options?.reacquireWhenVisible]);

  useEffect(() => {
    return () => {
      void controllerRef.current?.release();
    };
  }, []);

  return {
    status,
    supported: isWakeLockSupported(),
    request,
    release,
  };
}
