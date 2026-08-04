import { useState } from "react";

import { AuthErrorState } from "@/auth/components/AuthErrorState";
import { AuthStatus } from "@/auth/components/AuthStatus";
import { ConnectSpotifyButton } from "@/auth/components/ConnectSpotifyButton";
import { useAuth } from "@/auth/useAuth";

import styles from "./authComponents.module.css";

function formatApprox(dateMs: number | null): string {
  if (dateMs === null) {
    return "—";
  }
  return new Date(dateMs).toLocaleString("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function SpotifyAccountCard() {
  const {
    status,
    dataMode,
    profile,
    profileStatus,
    profileError,
    scopesGranted,
    accessTokenExpiresAt,
    logout,
    loadProfile,
    isAuthenticated,
  } = useAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);

  if (dataMode === "mock") {
    return (
      <div data-testid="spotify-account-card">
        <AuthStatus />
        <p className={styles.meta}>
          Modo demostración: no se requiere iniciar sesión con Spotify.
        </p>
      </div>
    );
  }

  if (status === "initializing") {
    return (
      <div data-testid="spotify-account-card">
        <p className={styles.meta}>Inicializando sesión…</p>
      </div>
    );
  }

  if (status === "authorizing") {
    return (
      <div data-testid="spotify-account-card">
        <AuthStatus />
        <p className={styles.meta}>Redirigiendo a Spotify…</p>
      </div>
    );
  }

  if (status === "refreshing") {
    return (
      <div data-testid="spotify-account-card">
        <AuthStatus />
        <p className={styles.meta}>Renovando sesión…</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div data-testid="spotify-account-card">
        <AuthStatus />
        <p className={styles.meta}>
          Conecta tu cuenta para que Desk Dock pueda controlar la reproducción en tus
          dispositivos.
        </p>
        <AuthErrorState />
        <ConnectSpotifyButton returnTo="/settings" />
      </div>
    );
  }

  return (
    <div data-testid="spotify-account-card" className={styles.accountConnected}>
      <AuthStatus />

      {profileStatus === "loading" || profileStatus === "idle" ? (
        <p className={styles.meta} data-testid="profile-loading">
          Cargando perfil…
        </p>
      ) : null}

      {profileStatus === "error" ? (
        <div className={styles.errorBox} role="alert" data-testid="profile-error">
          <p className={styles.errorMessage}>
            Cuenta conectada · no se pudo cargar el perfil
          </p>
          {profileError?.userMessage ? (
            <p className={styles.meta}>{profileError.userMessage}</p>
          ) : null}
          <button
            type="button"
            className={styles.secondaryButton}
            data-testid="retry-profile"
            onClick={() => {
              void loadProfile();
            }}
          >
            Reintentar perfil
          </button>
        </div>
      ) : null}

      {profileStatus === "loaded" && profile ? (
        <div className={styles.profileRow}>
          {profile.imageUrl ? (
            <img
              className={styles.avatar}
              src={profile.imageUrl}
              alt=""
              referrerPolicy="no-referrer"
              loading="lazy"
              data-testid="profile-avatar"
            />
          ) : (
            <div className={styles.avatarFallback} aria-hidden="true">
              {(profile.displayName ?? profile.id).slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <p className={styles.displayName} data-testid="profile-display-name">
              {profile.displayName ?? "Sin nombre público"}
            </p>
            <p className={styles.meta}>ID: {profile.id}</p>
            {profile.product ? (
              <p className={styles.meta}>Cuenta: {profile.product}</p>
            ) : null}
            {profile.country ? (
              <p className={styles.meta}>País: {profile.country}</p>
            ) : null}
          </div>
        </div>
      ) : null}

      <div>
        <p className={styles.metaStrong}>Permisos concedidos</p>
        <ul className={styles.scopeList} data-testid="granted-scopes">
          {scopesGranted.map((scope) => (
            <li key={scope.id}>{scope.label}</li>
          ))}
        </ul>
      </div>

      <p className={styles.meta}>
        Access token vence aprox.: {formatApprox(accessTokenExpiresAt)}
      </p>

      {confirmLogout ? (
        <div
          className={styles.confirmBox}
          role="group"
          aria-label="Confirmar desconexión"
        >
          <p className={styles.meta}>¿Desconectar Spotify de este dock?</p>
          <div className={styles.errorActions}>
            <button
              type="button"
              className={styles.dangerButton}
              data-testid="confirm-logout"
              onClick={() => {
                void logout().then(() => setConfirmLogout(false));
              }}
            >
              Desconectar
            </button>
            <button
              type="button"
              className={styles.ghostButton}
              onClick={() => setConfirmLogout(false)}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={styles.secondaryButton}
          data-testid="logout-spotify"
          onClick={() => setConfirmLogout(true)}
        >
          Desconectar
        </button>
      )}
    </div>
  );
}
