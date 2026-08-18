import type { ReactNode } from "react";

import { type PwaUpdateApi,PwaUpdateContext } from "@/pwa/pwaUpdateContext";

export function PwaUpdateProvider({
  value,
  children,
}: {
  value: PwaUpdateApi;
  children: ReactNode;
}) {
  return <PwaUpdateContext.Provider value={value}>{children}</PwaUpdateContext.Provider>;
}
