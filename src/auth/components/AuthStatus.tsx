import { useAuth } from "@/auth/useAuth";

import styles from "./authComponents.module.css";

const STATUS_LABELS: Record<string, string> = {
  initializing: "Inicializando…",
  mock: "Modo demostración",
  anonymous: "No conectado",
  authorizing: "Conectando…",
  authenticated: "Conectado",
  refreshing: "Renovando sesión…",
  error: "Error de sesión",
};

export function AuthStatus() {
  const { status, dataMode, isAuthenticated, profile } = useAuth();
  const label = STATUS_LABELS[status] ?? status;

  return (
    <p className={styles.statusLine} data-testid="auth-status">
      Estado: {label}
      {dataMode === "mock" ? " · Demo" : null}
      {isAuthenticated && profile?.displayName ? ` · ${profile.displayName}` : null}
    </p>
  );
}
