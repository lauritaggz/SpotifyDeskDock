import { createContext } from "react";

export interface PwaUpdateApi {
  needRefresh: boolean;
  offlineReady: boolean;
  applyUpdate: () => Promise<void>;
  dismissUpdate: () => void;
}

export const PwaUpdateContext = createContext<PwaUpdateApi | null>(null);
