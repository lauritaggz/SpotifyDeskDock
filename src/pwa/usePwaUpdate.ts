import { useContext } from "react";

import { type PwaUpdateApi,PwaUpdateContext } from "@/pwa/pwaUpdateContext";

export type { PwaUpdateApi };

export function usePwaUpdate(): PwaUpdateApi {
  const ctx = useContext(PwaUpdateContext);
  if (!ctx) {
    return {
      needRefresh: false,
      offlineReady: false,
      applyUpdate: async () => undefined,
      dismissUpdate: () => undefined,
    };
  }
  return ctx;
}
