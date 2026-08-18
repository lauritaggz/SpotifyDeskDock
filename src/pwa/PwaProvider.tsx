import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";

import type { PwaUpdateApi } from "@/pwa/pwaUpdateContext";
import { PwaUpdateProvider } from "@/pwa/PwaUpdateProvider";
import { registerPwa } from "@/pwa/registerPwa";

export function PwaProvider({ children }: { children: ReactNode }) {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [updateFn, setUpdateFn] = useState<((reload?: boolean) => Promise<void>) | null>(
    null,
  );

  useEffect(() => {
    const registration = registerPwa({
      onNeedRefresh: (update) => {
        setUpdateFn(() => update);
        setNeedRefresh(true);
      },
      onOfflineReady: () => setOfflineReady(true),
    });

    return () => {
      registration?.cleanup?.();
    };
  }, []);

  const applyUpdate = useCallback(async () => {
    if (!updateFn) {
      return;
    }
    setNeedRefresh(false);
    await updateFn(true);
  }, [updateFn]);

  const dismissUpdate = useCallback(() => {
    setNeedRefresh(false);
  }, []);

  const value = useMemo<PwaUpdateApi>(
    () => ({
      needRefresh,
      offlineReady,
      applyUpdate,
      dismissUpdate,
    }),
    [needRefresh, offlineReady, applyUpdate, dismissUpdate],
  );

  return <PwaUpdateProvider value={value}>{children}</PwaUpdateProvider>;
}
