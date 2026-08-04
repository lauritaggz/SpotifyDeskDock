import { ConnectSpotifyButton } from "@/auth/components/ConnectSpotifyButton";
import { useAuth } from "@/auth/useAuth";

import styles from "./authComponents.module.css";

export function AuthErrorState() {
  const { error, clearError, login } = useAuth();
  if (!error) {
    return null;
  }

  return (
    <div className={styles.errorBox} role="alert" data-testid="auth-error">
      <p className={styles.errorMessage}>{error.userMessage}</p>
      <div className={styles.errorActions}>
        {error.recoveryAction === "login" || error.retryable ? (
          <ConnectSpotifyButton />
        ) : null}
        {error.recoveryAction === "retry" ? (
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => {
              clearError();
              void login();
            }}
          >
            Reintentar
          </button>
        ) : null}
        <button type="button" className={styles.ghostButton} onClick={clearError}>
          Cerrar
        </button>
      </div>
    </div>
  );
}
