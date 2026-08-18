import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { ROUTES } from "@/app/routes";
import { useAuth } from "@/auth/useAuth";
import { loadAppConfig, maskClientId } from "@/config/env";
import { useDevices } from "@/devices/useDevices";
import { usePlayback } from "@/playback/usePlayback";
import { usePlayerCommands } from "@/player/commands/PlayerCommandsProvider";
import { getPwaDiagnostics } from "@/pwa/pwaDiagnostics";

import styles from "./Page.module.css";

function flag(value: boolean): string {
  return value ? "Sí" : "No";
}

export function DiagnosticsPage() {
  const config = loadAppConfig();
  const { getDiagnostics } = useAuth();
  const { getDiagnostics: getPlaybackDiagnostics } = usePlayback();
  const { getDiagnostics: getDevicesDiagnostics } = useDevices();
  const { getDiagnostics: getCommandDiagnostics } = usePlayerCommands();
  const [copied, setCopied] = useState(false);
  const [pwa, setPwa] = useState(() => getPwaDiagnostics());

  useEffect(() => {
    const refresh = () => setPwa(getPwaDiagnostics());
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    document.addEventListener("visibilitychange", refresh);
    document.addEventListener("fullscreenchange", refresh);
    const intervalId = window.setInterval(refresh, 4000);

    return () => {
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
      document.removeEventListener("visibilitychange", refresh);
      document.removeEventListener("fullscreenchange", refresh);
      window.clearInterval(intervalId);
    };
  }, []);

  const info = useMemo(() => {
    const auth = getDiagnostics();
    const playback = getPlaybackDiagnostics();
    const devices = getDevicesDiagnostics();
    const commands = getCommandDiagnostics();
    const orientation =
      typeof window !== "undefined" &&
      window.matchMedia("(orientation: portrait)").matches
        ? "vertical"
        : "horizontal";

    return [
      { label: "Versión", value: config.appVersion },
      { label: "Entorno", value: config.appEnv },
      { label: "dataMode", value: auth.dataMode },
      { label: "OAuth válido", value: flag(auth.oauthConfigValid) },
      { label: "Autenticado", value: flag(auth.authenticated) },
      { label: "Estado auth", value: auth.authStatus },
      { label: "Redirect URI", value: auth.redirectUri },
      {
        label: "Access token vence en",
        value:
          auth.accessTokenExpiresInMinutes === null
            ? "—"
            : `≈ ${auth.accessTokenExpiresInMinutes} min`,
      },
      { label: "Refresh disponible", value: flag(auth.refreshAvailable) },
      {
        label: "Scopes concedidos",
        value: auth.scopes.length > 0 ? auth.scopes.join(", ") : "—",
      },
      { label: "IndexedDB", value: flag(auth.indexedDbAvailable) },
      { label: "Web Crypto", value: flag(auth.webCryptoAvailable) },
      { label: "Última renovación", value: auth.lastRefreshAt ?? "—" },
      { label: "Perfil cargado", value: flag(auth.profileLoaded) },
      { label: "profileStatus", value: auth.profileStatus },
      {
        label: "profileRequestAttempted",
        value: flag(auth.profileRequestAttempted),
      },
      {
        label: "profileLastAttemptAt",
        value: auth.profileLastAttemptAt ?? "—",
      },
      {
        label: "profileErrorCode",
        value: auth.profileErrorCode ?? "—",
      },
      { label: "playbackStatus", value: playback.playbackStatus },
      {
        label: "playbackRequestAttempted",
        value: flag(playback.playbackRequestAttempted),
      },
      {
        label: "playbackLastSuccessAt",
        value: playback.playbackLastSuccessAt ?? "—",
      },
      {
        label: "playbackLastErrorCode",
        value: playback.playbackLastErrorCode ?? "—",
      },
      {
        label: "playbackLastHttpStatus",
        value:
          playback.playbackLastHttpStatus === null
            ? "—"
            : String(playback.playbackLastHttpStatus),
      },
      {
        label: "playbackPollIntervalMs",
        value:
          playback.playbackPollIntervalMs === null
            ? "—"
            : String(playback.playbackPollIntervalMs),
      },
      {
        label: "playbackRateLimitUntil",
        value: playback.playbackRateLimitUntil ?? "—",
      },
      { label: "devicesStatus", value: devices.devicesStatus },
      { label: "devicesCount", value: String(devices.devicesCount) },
      {
        label: "devicesLastSuccessAt",
        value: devices.devicesLastSuccessAt ?? "—",
      },
      {
        label: "devicesLastErrorCode",
        value: devices.devicesLastErrorCode ?? "—",
      },
      {
        label: "devicesPollIntervalMs",
        value:
          devices.devicesPollIntervalMs === null
            ? "—"
            : String(devices.devicesPollIntervalMs),
      },
      { label: "pageVisibility", value: playback.pageVisibility },
      { label: "online", value: flag(playback.online) },
      {
        label: "activeItemType",
        value: playback.activeItemType ?? "—",
      },
      {
        label: "activeDeviceType",
        value: playback.activeDeviceType ?? "—",
      },
      { label: "lastCommandType", value: commands.lastCommandType ?? "—" },
      { label: "lastCommandStatus", value: commands.lastCommandStatus ?? "—" },
      { label: "lastCommandAt", value: commands.lastCommandAt ?? "—" },
      {
        label: "lastCommandHttpStatus",
        value:
          commands.lastCommandHttpStatus === null
            ? "—"
            : String(commands.lastCommandHttpStatus),
      },
      {
        label: "lastCommandErrorCode",
        value: commands.lastCommandErrorCode ?? "—",
      },
      {
        label: "commandQueueLength",
        value: String(commands.commandQueueLength),
      },
      {
        label: "commandPendingTypes",
        value:
          commands.commandPendingTypes.length > 0
            ? commands.commandPendingTypes.join(", ")
            : "—",
      },
      {
        label: "commandsBlockedUntil",
        value: commands.commandsBlockedUntil ?? "—",
      },
      {
        label: "optimisticStateActive",
        value: flag(commands.optimisticStateActive),
      },
      {
        label: "seekInteractionState",
        value: commands.seekInteractionState,
      },
      {
        label: "volumeInteractionState",
        value: commands.volumeInteractionState,
      },
      {
        label: "activeDeviceSupportsVolume",
        value:
          commands.activeDeviceSupportsVolume === null
            ? "—"
            : flag(commands.activeDeviceSupportsVolume),
      },
      {
        label: "activeDeviceRestricted",
        value:
          commands.activeDeviceRestricted === null
            ? "—"
            : flag(commands.activeDeviceRestricted),
      },
      { label: "Client ID", value: maskClientId(config.spotifyClientId) },
      {
        label: "Sesión persistente autorizada",
        value: auth.refreshIssuedAt ?? "—",
      },
      {
        label: "Reautorización recomendada",
        value: auth.reauthRecommendedAt ?? "—",
      },
      { label: "pwa.displayMode", value: pwa.displayMode },
      { label: "pwa.installed", value: flag(pwa.installed) },
      {
        label: "pwa.installPromptAvailable",
        value: flag(pwa.installPromptAvailable),
      },
      { label: "pwa.serviceWorkerState", value: pwa.serviceWorkerState },
      { label: "pwa.serviceWorkerVersion", value: pwa.serviceWorkerVersion },
      { label: "pwa.online", value: flag(pwa.online) },
      {
        label: "dock.fullscreenSupported",
        value: flag(pwa.fullscreenSupported),
      },
      { label: "dock.fullscreenActive", value: flag(pwa.fullscreenActive) },
      {
        label: "dock.orientationSupported",
        value: flag(pwa.orientationSupported),
      },
      { label: "dock.wakeLockSupported", value: flag(pwa.wakeLockSupported) },
      { label: "dock.wakeLockActive", value: flag(pwa.wakeLockActive) },
      { label: "dock.dockModePreferred", value: flag(pwa.dockModePreferred) },
      { label: "Orientación viewport", value: orientation },
      {
        label: "Viewport",
        value:
          typeof window !== "undefined"
            ? `${window.innerWidth} × ${window.innerHeight} px`
            : "n/d",
      },
    ];
  }, [
    config.appEnv,
    config.appVersion,
    config.spotifyClientId,
    getDiagnostics,
    getPlaybackDiagnostics,
    getDevicesDiagnostics,
    getCommandDiagnostics,
    pwa,
  ]);

  const copySafeDiagnostics = async () => {
    const payload = {
      auth: getDiagnostics(),
      playback: getPlaybackDiagnostics(),
      devices: getDevicesDiagnostics(),
      commands: getCommandDiagnostics(),
      pwa: getPwaDiagnostics(),
    };
    const text = JSON.stringify(payload, null, 2);
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <main className={styles.page} data-testid="diagnostics-page">
      <section className={styles.card}>
        <p className={styles.eyebrow}>Diagnóstico</p>
        <h1 className={styles.title}>Información técnica</h1>
        <p className={styles.copy}>
          Datos seguros del entorno. No se muestran secretos ni tokens.
        </p>
        <dl className={styles.list} data-testid="diagnostics-list">
          {info.map((item) => (
            <div key={item.label} className={styles.row}>
              <dt>{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.cta}
            data-testid="copy-diagnostics"
            onClick={() => {
              void copySafeDiagnostics();
            }}
          >
            {copied ? "Copiado" : "Copiar diagnóstico seguro"}
          </button>
          <Link to={ROUTES.home} className={styles.ctaSecondary}>
            Volver al dock
          </Link>
        </div>
      </section>
    </main>
  );
}
