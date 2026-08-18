import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { ROUTES } from "@/app/routes";
import { SpotifyAccountCard } from "@/auth/components/SpotifyAccountCard";
import { loadAppConfig } from "@/config/env";
import { DockModeSection } from "@/pwa/components/DockModeSection";
import { PwaInstallSection } from "@/pwa/components/PwaInstallSection";
import { MOCK_DEVICES, MOCK_PLAYLISTS } from "@/spotify/mock/fixtures";
import { createMockVoiceSearchProvider } from "@/voice/mockVoiceSearchProvider";

import styles from "./SettingsPage.module.css";

export function SettingsPage() {
  const config = loadAppConfig();
  const voiceSupported = useMemo(() => createMockVoiceSearchProvider().isSupported(), []);

  const [preferredDevice, setPreferredDevice] = useState("device-pc");
  const [rememberDevice, setRememberDevice] = useState(true);
  const [enabledPlaylists, setEnabledPlaylists] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(MOCK_PLAYLISTS.map((p) => [p.id, true])),
  );
  const [bgIntensity, setBgIntensity] = useState(55);
  const [bgBlur, setBgBlur] = useState(28);
  const [showClock, setShowClock] = useState(true);
  const [showTrackCount, setShowTrackCount] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  const togglePlaylist = (id: string) => {
    setEnabledPlaylists((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }));
  };

  return (
    <main className={styles.page} data-testid="settings-page">
      <div className={styles.backdrop} aria-hidden="true" />
      <div className={styles.shell}>
        <header className={styles.header}>
          <Link to={ROUTES.home} className={styles.back} data-testid="settings-back">
            ← Volver
          </Link>
          <h1 className={styles.title}>Configuración</h1>
          <p className={styles.subtitle}>
            Ajustes del dock. La cuenta de Spotify es real en modo spotify; el resto puede
            seguir simulado en este sprint.
          </p>
        </header>

        <section className={styles.card} aria-labelledby="account-heading">
          <h2 id="account-heading">Cuenta de Spotify</h2>
          <SpotifyAccountCard />
        </section>

        <PwaInstallSection />
        <DockModeSection />

        <section className={styles.card} aria-labelledby="device-heading">
          <h2 id="device-heading">Dispositivo preferido</h2>
          <label className={styles.field} htmlFor="preferred-device">
            Dispositivo predeterminado
            <select
              id="preferred-device"
              value={preferredDevice}
              onChange={(event) => setPreferredDevice(event.target.value)}
            >
              {MOCK_DEVICES.map((device) => (
                <option key={device.id ?? device.name} value={device.id ?? ""}>
                  {device.name}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={rememberDevice}
              onChange={(event) => setRememberDevice(event.target.checked)}
            />
            Recordar dispositivo
          </label>
        </section>

        <section className={styles.card} aria-labelledby="playlist-heading">
          <h2 id="playlist-heading">Playlists autorizadas</h2>
          <div className={styles.playlistRow}>
            <span>Me gusta</span>
            <span className={styles.badge}>Fijo</span>
          </div>
          {MOCK_PLAYLISTS.map((playlist) => (
            <label key={playlist.id} className={styles.check}>
              <input
                type="checkbox"
                checked={enabledPlaylists[playlist.id] ?? true}
                onChange={() => togglePlaylist(playlist.id)}
              />
              {playlist.name}
            </label>
          ))}
        </section>

        <section className={styles.card} aria-labelledby="appearance-heading">
          <h2 id="appearance-heading">Apariencia</h2>
          <label className={styles.field} htmlFor="bg-intensity">
            Intensidad del fondo ({bgIntensity}%)
            <input
              id="bg-intensity"
              type="range"
              min={20}
              max={80}
              value={bgIntensity}
              onChange={(event) => setBgIntensity(Number(event.target.value))}
            />
          </label>
          <label className={styles.field} htmlFor="bg-blur">
            Desenfoque ({bgBlur}px)
            <input
              id="bg-blur"
              type="range"
              min={8}
              max={40}
              value={bgBlur}
              onChange={(event) => setBgBlur(Number(event.target.value))}
            />
          </label>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={showClock}
              onChange={(event) => setShowClock(event.target.checked)}
            />
            Mostrar reloj
          </label>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={showTrackCount}
              onChange={(event) => setShowTrackCount(event.target.checked)}
            />
            Mostrar número de canciones
          </label>
        </section>

        <section className={styles.card} aria-labelledby="voice-heading">
          <h2 id="voice-heading">Voz</h2>
          <p className={styles.meta}>
            Compatibilidad: {voiceSupported ? "disponible (mock)" : "no disponible"}
          </p>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={voiceEnabled}
              onChange={(event) => setVoiceEnabled(event.target.checked)}
              disabled={!voiceSupported}
            />
            Mostrar botón de voz
          </label>
          <p className={styles.hint}>
            El reconocimiento real se implementará en un sprint posterior.
          </p>
        </section>

        <section className={styles.card} aria-labelledby="system-heading">
          <h2 id="system-heading">Sistema</h2>
          <dl className={styles.list}>
            <div>
              <dt>Modo de datos</dt>
              <dd>{config.dataMode}</dd>
            </div>
            <div>
              <dt>Modo mock</dt>
              <dd>{config.enableMocks ? "Activo" : "Inactivo"}</dd>
            </div>
            <div>
              <dt>Versión</dt>
              <dd>{config.appVersion}</dd>
            </div>
          </dl>
          <Link to={ROUTES.diagnostics} className={styles.linkButton}>
            Abrir diagnóstico
          </Link>
          <button
            type="button"
            className={styles.buttonSecondary}
            onClick={() => {
              setPreferredDevice("device-pc");
              setRememberDevice(true);
              setBgIntensity(55);
              setBgBlur(28);
              setShowClock(true);
              setShowTrackCount(true);
              setVoiceEnabled(true);
              setEnabledPlaylists(
                Object.fromEntries(MOCK_PLAYLISTS.map((p) => [p.id, true])),
              );
            }}
          >
            Restablecer configuración
          </button>
        </section>
      </div>
    </main>
  );
}
