import type { ReactNode } from "react";

/**
 * Sprint 3.1: portrait es un layout válido (ya no bloquea).
 */
export interface OrientationGateProps {
  children: ReactNode;
}

export function OrientationGate({ children }: OrientationGateProps) {
  return <>{children}</>;
}
