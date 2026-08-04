import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { ROUTES } from "@/app/routes";
import { ConnectSpotifyButton } from "@/auth/components/ConnectSpotifyButton";
import { useAuth } from "@/auth/useAuth";
import { SettingsIcon } from "@/components/icons";
import { DeviceFloatingControl } from "@/devices/components/DeviceFloatingControl";
import { DevicePopover } from "@/devices/components/DevicePopover";
import { Clock } from "@/player/components/Clock";
import { DebugPanel } from "@/player/components/DebugPanel";
import { DockBackground } from "@/player/components/DockBackground";
import { NowPlayingPanel } from "@/player/components/NowPlayingPanel";
import { usePlayerDockState } from "@/player/hooks/usePlayerDockState";
import { useProgressTicker } from "@/player/hooks/useProgressTicker";
import { useSpotifyPlayerDock } from "@/player/hooks/useSpotifyPlayerDock";
import { DockShortcutBar } from "@/playlists/components/DockShortcutBar";
import { toDockPlaylistShortcut } from "@/spotify/mock/fixtures";
import { VoiceSearchDialog } from "@/voice/components/VoiceSearchDialog";
import { createMockVoiceSearchProvider } from "@/voice/mockVoiceSearchProvider";

import styles from "./PlayerDock.module.css";

function MockPlayerDock() {
  const { config, viewModel, likedShortcut, actions } = usePlayerDockState();
  const { dataMode } = useAuth();

  const {
    status,
    playback,
    devices,
    playlists,
    selectedPlaylistId,
    errorMessage,
    scenario,
  } = viewModel;

  const interactive = status === "ready" || status === "restricted" || status === "empty";
  const isPlaying = Boolean(playback?.isPlaying);

  const deviceMenuId = useId();
  const deviceAnchorRef = useRef<HTMLDivElement>(null);
  const [deviceMenuOpen, setDeviceMenuOpen] = useState(false);

  const voiceProvider = useMemo(() => createMockVoiceSearchProvider(), []);
  const voiceSupported = voiceProvider.isSupported();
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [recognizedText, setRecognizedText] = useState("Escuchando…");

  useProgressTicker({
    isPlaying,
    progressMs: playback?.progressMs ?? null,
    durationMs: playback?.item?.durationMs ?? null,
    enabled: status === "ready" && Boolean(playback?.item),
    onTick: actions.seek,
  });

  const activeDevice = playback?.device ?? devices.find((d) => d.isActive) ?? null;
  const activeDeviceName = activeDevice?.name ?? "Sin dispositivo";
  const playlistShortcuts = playlists
    .map(toDockPlaylistShortcut)
    .filter(
      (item): item is Extract<typeof item, { type: "playlist" }> =>
        item.type === "playlist",
    );

  const openVoice = async () => {
    if (!voiceSupported) {
      return;
    }
    setVoiceOpen(true);
    setVoiceListening(true);
    setRecognizedText("Escuchando…");
    try {
      const phrase = await voiceProvider.startListening();
      setRecognizedText(`“${phrase}”`);
      setVoiceListening(false);
    } catch {
      setVoiceListening(false);
      setRecognizedText("No se detectó una frase");
    }
  };

  const closeVoice = () => {
    voiceProvider.stopListening();
    setVoiceOpen(false);
    setVoiceListening(false);
  };

  const [compactHeight, setCompactHeight] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-height: 400px)");
    const update = () => setCompactHeight(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return (
    <div className={styles.root} data-testid="player-dock">
      <DockBackground artworkUrl={playback?.item?.artworkUrl ?? null} variant="blur" />

      <section className={styles.dock} aria-label="Desk Dock">
        <header className={styles.topbar}>
          <span className={styles.topSpacer} aria-hidden="true" />
          <div className={styles.topCenter}>
            <Clock />
            {dataMode === "mock" ? (
              <span className={styles.modeBadge} data-testid="demo-badge">
                Demo
              </span>
            ) : null}
          </div>
          <Link
            to={ROUTES.settings}
            className={styles.settings}
            aria-label="Ajustes"
            data-testid="settings-link"
          >
            <SettingsIcon />
          </Link>
        </header>

        <div className={styles.main}>
          <NowPlayingPanel
            status={status}
            playback={playback}
            errorMessage={errorMessage}
            interactive={interactive}
            imageFit="cover"
            voiceSupported={voiceSupported}
            voiceListening={voiceListening}
            deviceSlot={
              <div ref={deviceAnchorRef}>
                <DeviceFloatingControl
                  deviceName={activeDeviceName}
                  deviceType={activeDevice?.type ?? null}
                  expanded={deviceMenuOpen}
                  controlsId={deviceMenuId}
                  onToggle={() => setDeviceMenuOpen((open) => !open)}
                />
                <DevicePopover
                  id={deviceMenuId}
                  open={deviceMenuOpen}
                  devices={devices}
                  activeDeviceId={activeDevice?.id ?? null}
                  anchorRef={deviceAnchorRef}
                  onClose={() => setDeviceMenuOpen(false)}
                  onSelect={(deviceId) => {
                    actions.selectDevice(deviceId);
                    setDeviceMenuOpen(false);
                  }}
                />
              </div>
            }
            previousAriaLabel={
              (playback?.progressMs ?? 0) > 3000
                ? "Reiniciar canción"
                : "Canción anterior"
            }
            onRetry={() => {
              void actions.refresh();
            }}
            onSeek={actions.seek}
            onTogglePlay={actions.togglePlay}
            onPrevious={actions.skipPrevious}
            onNext={actions.skipNext}
            onToggleShuffle={actions.toggleShuffle}
            onCycleRepeat={actions.cycleRepeat}
            onVoiceSearch={() => {
              void openVoice();
            }}
          />
        </div>

        {!compactHeight ? (
          <div className={styles.footerMock}>
            <DockShortcutBar
              liked={likedShortcut}
              playlists={playlistShortcuts}
              selectedId={selectedPlaylistId}
              onSelectLiked={actions.selectLikedSongs}
              onSelectPlaylist={actions.selectPlaylist}
            />
          </div>
        ) : null}

        <VoiceSearchDialog
          open={voiceOpen}
          statusText="Escuchando…"
          recognizedText={recognizedText}
          onCancel={closeVoice}
          onConfirm={closeVoice}
        />
      </section>

      {import.meta.env.DEV && config.enableDebugPanel ? (
        <DebugPanel
          scenario={scenario}
          onChange={(next) => {
            void actions.changeScenario(next);
          }}
        />
      ) : null}
    </div>
  );
}

function SpotifyPlayerDock() {
  const {
    viewModel,
    actions,
    playbackMeta,
    devicesMeta,
    writeDisabled,
    commands,
    commandsBlocked,
  } = useSpotifyPlayerDock();
  const { profile } = useAuth();

  const { status, playback, devices, errorMessage } = viewModel;

  const interactive = status === "ready" || status === "restricted" || status === "empty";

  const deviceMenuId = useId();
  const deviceAnchorRef = useRef<HTMLDivElement>(null);

  const activeDevice = playback?.device ?? devices.find((d) => d.isActive) ?? null;
  const activeDeviceName = activeDevice?.name ?? "Sin dispositivo";

  const showStale =
    playbackMeta.status === "stale" ||
    playbackMeta.status === "rate-limited" ||
    !playbackMeta.online;

  const volumeDraft =
    commands.volumeInteraction.kind === "editing" ||
    commands.volumeInteraction.kind === "submitting"
      ? commands.volumeInteraction.draft
      : (activeDevice?.volumePercent ?? null);

  return (
    <div className={styles.root} data-testid="player-dock">
      <DockBackground
        artworkUrl={playback?.item?.artworkUrl ?? null}
        variant="ambient"
        seed={playback?.item?.id ?? playback?.item?.artworkUrl ?? null}
      />

      <section className={styles.dock} aria-label="Desk Dock">
        <header className={styles.topbar}>
          <span className={styles.topSpacer} aria-hidden="true" />
          <div className={styles.topCenter}>
            <Clock />
            <span className={styles.modeBadge} data-testid="live-playback-badge">
              Spotify Connect
              {profile?.displayName ? ` · ${profile.displayName}` : ""}
            </span>
          </div>
          <Link
            to={ROUTES.settings}
            className={styles.settings}
            aria-label="Ajustes"
            data-testid="settings-link"
          >
            <SettingsIcon />
          </Link>
        </header>

        <div className={styles.main}>
          <NowPlayingPanel
            status={status}
            playback={playback}
            errorMessage={errorMessage}
            interactive={interactive}
            writeDisabled={writeDisabled}
            imageFit="contain"
            explicit={playbackMeta.explicit}
            privateSession={playbackMeta.privateSession}
            spotifyUrl={playbackMeta.spotifyUrl}
            showAttribution={Boolean(playback?.item)}
            capabilities={playbackMeta.capabilities}
            pendingTypes={commands.commandState.pending}
            commandsBlocked={commandsBlocked}
            stale={showStale}
            staleOffline={!playbackMeta.online}
            volumePercent={volumeDraft}
            volumeSupported={Boolean(
              activeDevice?.supportsVolume && activeDevice.volumePercent !== null,
            )}
            volumeDisabledReason="Este dispositivo no permite cambiar el volumen"
            voiceSupported={false}
            voiceListening={false}
            deviceSlot={
              <div ref={deviceAnchorRef}>
                <DeviceFloatingControl
                  deviceName={activeDeviceName}
                  deviceType={activeDevice?.type ?? null}
                  expanded={devicesMeta.popoverOpen}
                  controlsId={deviceMenuId}
                  onToggle={() => devicesMeta.setPopoverOpen(!devicesMeta.popoverOpen)}
                />
                <DevicePopover
                  id={deviceMenuId}
                  open={devicesMeta.popoverOpen}
                  devices={devices}
                  activeDeviceId={activeDevice?.id ?? null}
                  transferringDeviceId={devicesMeta.transferringDeviceId}
                  anchorRef={deviceAnchorRef}
                  onClose={() => devicesMeta.setPopoverOpen(false)}
                  onSelect={(deviceId) => {
                    actions.selectDevice(deviceId);
                  }}
                />
              </div>
            }
            previousAriaLabel={
              (playback?.progressMs ?? 0) > 3000
                ? "Reiniciar canción"
                : "Canción anterior"
            }
            onRetry={() => {
              void actions.refresh();
              commands.clearCommandError();
            }}
            onSeekStart={(ms) => commands.beginSeekDrag(ms)}
            onSeekChange={(ms) => commands.updateSeekDrag(ms)}
            onSeek={(ms) => {
              void commands.commitSeek(ms);
            }}
            onVolumeChange={(v) => commands.updateVolumeDraft(v)}
            onVolumeCommit={(v) => {
              void commands.commitVolume(v);
            }}
            onTogglePlay={actions.togglePlay}
            onPrevious={actions.skipPrevious}
            onNext={actions.skipNext}
            onToggleShuffle={actions.toggleShuffle}
            onCycleRepeat={actions.cycleRepeat}
            onVoiceSearch={() => undefined}
          />
        </div>
      </section>
    </div>
  );
}

function ConnectGate() {
  const { status: authStatus } = useAuth();

  return (
    <div className={styles.root} data-testid="player-dock">
      <DockBackground artworkUrl={null} variant="abstract" />
      <section className={styles.dock} aria-label="Desk Dock">
        <header className={styles.topbar}>
          <span className={styles.topSpacer} aria-hidden="true" />
          <Clock />
          <Link
            to={ROUTES.settings}
            className={styles.settings}
            aria-label="Ajustes"
            data-testid="settings-link"
          >
            <SettingsIcon />
          </Link>
        </header>
        <div className={styles.connectGate} data-testid="connect-gate">
          <p className={styles.connectTitle}>Conecta Spotify</p>
          <p className={styles.connectCopy}>
            Conecta tu cuenta para ver la reproducción real en tus dispositivos Spotify
            Connect.
          </p>
          {authStatus === "initializing" ? (
            <p className={styles.modeBadge}>Inicializando…</p>
          ) : (
            <ConnectSpotifyButton returnTo="/" />
          )}
        </div>
      </section>
    </div>
  );
}

export function PlayerDock() {
  const { dataMode, status: authStatus, isAuthenticated } = useAuth();
  const needsConnect =
    dataMode === "spotify" &&
    (authStatus === "anonymous" ||
      authStatus === "error" ||
      authStatus === "initializing");

  if (dataMode === "mock") {
    return <MockPlayerDock />;
  }

  if (needsConnect || !isAuthenticated) {
    return <ConnectGate />;
  }

  return <SpotifyPlayerDock />;
}
