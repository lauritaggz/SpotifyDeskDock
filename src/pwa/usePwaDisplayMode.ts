import { useEffect, useState } from "react";

import { detectDisplayMode } from "@/pwa/displayMode";
import type { PwaDisplayMode } from "@/pwa/types";

const DISPLAY_MODE_QUERIES = [
  "(display-mode: fullscreen)",
  "(display-mode: standalone)",
  "(display-mode: minimal-ui)",
  "(display-mode: browser)",
] as const;

export function usePwaDisplayMode(): PwaDisplayMode {
  const [mode, setMode] = useState<PwaDisplayMode>(() => detectDisplayMode());

  useEffect(() => {
    const refresh = () => setMode(detectDisplayMode());
    refresh();

    const mediaLists = DISPLAY_MODE_QUERIES.map((query) => {
      try {
        return window.matchMedia(query);
      } catch {
        return null;
      }
    }).filter((list): list is MediaQueryList => list != null);

    for (const list of mediaLists) {
      list.addEventListener("change", refresh);
    }

    return () => {
      for (const list of mediaLists) {
        list.removeEventListener("change", refresh);
      }
    };
  }, []);

  return mode;
}
