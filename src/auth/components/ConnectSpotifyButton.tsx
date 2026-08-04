import { useAuth } from "@/auth/useAuth";

import styles from "./authComponents.module.css";

interface ConnectSpotifyButtonProps {
  returnTo?: string;
  className?: string;
}

export function ConnectSpotifyButton({
  returnTo = "/settings",
  className,
}: ConnectSpotifyButtonProps) {
  const { login, status } = useAuth();
  const busy = status === "authorizing";

  return (
    <button
      type="button"
      className={className ?? styles.primaryButton}
      data-testid="connect-spotify"
      disabled={busy}
      onClick={() => {
        void login(returnTo);
      }}
    >
      {busy ? "Conectando…" : "Conectar con Spotify"}
    </button>
  );
}
