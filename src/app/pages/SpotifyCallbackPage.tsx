import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { ROUTES } from "@/app/routes";
import { AuthError } from "@/auth/auth.types";
import { clearPkceAttempt } from "@/auth/authStorage";
import { useAuth } from "@/auth/useAuth";
import styles from "@/pages/Page.module.css";

type CallbackUiState =
  "validating" | "connecting" | "success" | "cancelled" | "error" | "stale";

/** Sobrevive a remount de Strict Mode tras limpiar la URL. */
let capturedCallbackSearch: string | null = null;

/** Solo para pruebas. */
// eslint-disable-next-line react-refresh/only-export-components
export function resetCallbackSearchCapture(): void {
  capturedCallbackSearch = null;
}

function takeCallbackParams(): URLSearchParams {
  if (capturedCallbackSearch === null) {
    capturedCallbackSearch = window.location.search;
    window.history.replaceState({}, document.title, ROUTES.callback);
  }
  return new URLSearchParams(capturedCallbackSearch);
}

function hasOauthPayload(params: URLSearchParams): boolean {
  if (params.get("error")) {
    return true;
  }
  return Boolean(params.get("code") && params.get("state"));
}

/**
 * Página de callback OAuth. Idempotente ante Strict Mode.
 * /callback vacío no reintenta un OAuth consumido.
 */
export function SpotifyCallbackPage() {
  const { handleCallback, clearError, error, status, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const decisionRef = useRef<"oauth" | "empty" | null>(null);
  const oauthStartedRef = useRef(false);
  const paramsRef = useRef<URLSearchParams | null>(null);
  const [ui, setUi] = useState<CallbackUiState>("validating");
  const [message, setMessage] = useState("Validando autorización…");

  useEffect(() => {
    if (decisionRef.current !== null) {
      return;
    }

    const params = takeCallbackParams();
    paramsRef.current = params;

    if (hasOauthPayload(params)) {
      decisionRef.current = "oauth";
      return;
    }

    decisionRef.current = "empty";
  }, []);

  // /callback sin payload OAuth
  useEffect(() => {
    if (decisionRef.current !== "empty") {
      return;
    }
    if (status === "initializing") {
      setUi("validating");
      setMessage("Validando autorización…");
      return;
    }
    if (isAuthenticated) {
      navigate(ROUTES.settings, { replace: true });
      return;
    }
    clearPkceAttempt();
    clearError();
    setUi("stale");
    setMessage("Esta autorización ya no está disponible");
  }, [clearError, isAuthenticated, navigate, status]);

  // Procesar code+state o error de Spotify
  useEffect(() => {
    if (decisionRef.current !== "oauth") {
      return;
    }
    if (oauthStartedRef.current) {
      return;
    }
    oauthStartedRef.current = true;

    const params = paramsRef.current ?? takeCallbackParams();

    const run = async () => {
      if (params.get("error") === "access_denied") {
        setUi("cancelled");
        setMessage("Autorización cancelada");
      } else {
        setUi("connecting");
        setMessage("Conectando con Spotify…");
      }

      try {
        const { returnTo, profileLoaded } = await handleCallback(params);
        if (!profileLoaded) {
          // Sesión válida; el perfil se reintenta en /settings.
          navigate(ROUTES.settings, { replace: true });
          return;
        }
        setUi("success");
        setMessage("Cuenta conectada");
        window.setTimeout(() => {
          navigate(returnTo, { replace: true });
        }, 600);
      } catch (err) {
        if (err instanceof AuthError && err.code === "authorization_denied") {
          setUi("cancelled");
          setMessage("Autorización cancelada");
        } else {
          setUi("error");
          setMessage("No se pudo conectar");
        }
      }
    };

    void run();
  }, [handleCallback, navigate]);

  const goReconnect = () => {
    clearPkceAttempt();
    clearError();
    navigate(ROUTES.settings, { replace: true });
  };

  const goHome = () => {
    navigate(ROUTES.home, { replace: true });
  };

  return (
    <main className={styles.page} data-testid="callback-page">
      <section className={styles.card} aria-live="polite">
        <p className={styles.eyebrow}>Spotify</p>
        <h1 className={styles.title}>{message}</h1>
        {ui === "validating" || ui === "connecting" ? (
          <p className={styles.copy}>Un momento…</p>
        ) : null}
        {ui === "success" ? <p className={styles.copy}>Redirigiendo…</p> : null}
        {ui === "cancelled" || ui === "error" ? (
          <>
            <p className={styles.copy}>
              {error?.userMessage ??
                (ui === "cancelled"
                  ? "La autorización fue cancelada."
                  : "No se pudo completar la conexión.")}
            </p>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.cta}
                data-testid="callback-reconnect"
                onClick={goReconnect}
              >
                Volver a conectar
              </button>
              <button
                type="button"
                className={styles.ctaSecondary}
                data-testid="callback-home"
                onClick={goHome}
              >
                Volver al dock
              </button>
            </div>
          </>
        ) : null}
        {ui === "stale" ? (
          <>
            <p className={styles.copy}>
              Inicia una conexión nueva desde Configuración. No se puede reutilizar una
              autorización anterior.
            </p>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.cta}
                data-testid="callback-reconnect"
                onClick={goReconnect}
              >
                Volver a conectar
              </button>
              <button
                type="button"
                className={styles.ctaSecondary}
                data-testid="callback-home"
                onClick={goHome}
              >
                Volver al dock
              </button>
            </div>
          </>
        ) : null}
      </section>
    </main>
  );
}
