import type { ReactNode } from "react";

import { Slider } from "@/components/Slider/Slider";
import { NoActivePlayback } from "@/playback/components/NoActivePlayback";
import { PlaybackErrorState } from "@/playback/components/PlaybackErrorState";
import stateStyles from "@/playback/components/PlaybackStates.module.css";
import type { PlaybackCapabilities } from "@/playback/playback.types";
import { AlbumArtworkCard } from "@/player/components/AlbumArtworkCard";
import { DockStatusPanel } from "@/player/components/DockStatusPanel";
import { PlaybackControls } from "@/player/components/PlaybackControls";
import { PlaybackProgress } from "@/player/components/PlaybackProgress";
import { artistNames } from "@/player/playbackUtils";
import type { DockUiStatus } from "@/player/player.types";
import type { PlaybackState, RepeatMode } from "@/spotify/types";

import styles from "./NowPlayingPanel.module.css";

export type ContentTransitionState = "stable" | "changing";

export interface NowPlayingPanelProps {
  status: DockUiStatus;
  playback: PlaybackState | null;
  errorMessage: string | null;
  interactive: boolean;
  writeDisabled?: boolean;
  imageFit?: "contain" | "cover";
  explicit?: boolean;
  privateSession?: boolean;
  spotifyUrl?: string | null;
  showAttribution?: boolean;
  capabilities?: PlaybackCapabilities | null;
  pendingTypes?: ReadonlySet<string>;
  commandsBlocked?: boolean;
  volumePercent?: number | null;
  volumeSupported?: boolean;
  volumeDisabledReason?: string;
  voiceSupported: boolean;
  voiceListening: boolean;
  contentTransition?: ContentTransitionState;
  /** Badge stale compacto (no en header). */
  stale?: boolean;
  staleOffline?: boolean;
  /** Slot único para el control de dispositivos (dentro del panel). */
  deviceSlot?: ReactNode;
  previousAriaLabel?: string;
  onRetry: () => void;
  onSeek: (ms: number) => void;
  onSeekStart?: (ms: number) => void;
  onSeekChange?: (ms: number) => void;
  onVolumeChange?: (value: number) => void;
  onVolumeCommit?: (value: number) => void;
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onVoiceSearch: () => void;
}

export function NowPlayingPanel({
  status,
  playback,
  errorMessage,
  interactive,
  writeDisabled = false,
  imageFit = "cover",
  explicit = false,
  privateSession = false,
  spotifyUrl = null,
  showAttribution = false,
  capabilities = null,
  pendingTypes,
  commandsBlocked = false,
  volumePercent = null,
  volumeSupported = false,
  volumeDisabledReason,
  voiceSupported,
  voiceListening,
  contentTransition = "stable",
  stale = false,
  staleOffline = false,
  deviceSlot,
  previousAriaLabel,
  onRetry,
  onSeek,
  onSeekStart,
  onSeekChange,
  onVolumeChange,
  onVolumeCommit,
  onTogglePlay,
  onPrevious,
  onNext,
  onToggleShuffle,
  onCycleRepeat,
  onVoiceSearch,
}: NowPlayingPanelProps) {
  const title = playback?.item?.title ?? "Sin título";
  const artist = artistNames(playback?.item?.artists);
  const album = playback?.item?.albumOrShowName ?? playback?.context?.name ?? null;
  const context = resolveContextLabel(playback);
  const showEmpty = status === "empty";
  const showError = status === "error";
  const showOverlay =
    status !== "ready" && status !== "restricted" && !showEmpty && !showError;

  const noDevice = !playback?.device?.id;
  const reasonBlocked = commandsBlocked
    ? "Spotify está limitando las peticiones. Espera un momento."
    : noDevice
      ? "No hay dispositivo activo"
      : undefined;
  const disallow = "Spotify no permite esta acción en el contenido actual";

  const canPlayPause = Boolean(
    !commandsBlocked &&
    (capabilities
      ? playback?.isPlaying
        ? capabilities.canPause
        : capabilities.canResume
      : true),
  );
  const canSkipNext = Boolean(
    !commandsBlocked && (capabilities ? capabilities.canSkipNext : true),
  );
  const canSkipPrevious = Boolean(
    !commandsBlocked &&
    (capabilities
      ? capabilities.canSkipPrevious ||
        (capabilities.canSeek && (playback?.progressMs ?? 0) > 3000)
      : true),
  );
  const canShuffle = Boolean(
    !commandsBlocked && (capabilities ? capabilities.canToggleShuffle : true),
  );
  const canRepeat = Boolean(
    !commandsBlocked &&
    (capabilities ? capabilities.canRepeatContext || capabilities.canRepeatTrack : true),
  );
  const canSeek = Boolean(
    (capabilities ? capabilities.canSeek : true) &&
    (playback?.item?.durationMs ?? 0) > 0 &&
    !writeDisabled &&
    !commandsBlocked,
  );

  const pendingBusy = Boolean(
    pendingTypes &&
    (pendingTypes.has("pause") ||
      pendingTypes.has("resume") ||
      pendingTypes.has("seek") ||
      pendingTypes.has("next") ||
      pendingTypes.has("previous") ||
      pendingTypes.has("transfer")),
  );

  const statusSignal = (() => {
    if (pendingBusy) {
      return { kind: "pending" as const, text: "Comando en proceso" };
    }
    if (commandsBlocked) {
      return { kind: "rate" as const, text: "Límite de peticiones" };
    }
    if (stale) {
      return {
        kind: "stale" as const,
        text: staleOffline ? "Sin conexión" : "Información desactualizada",
      };
    }
    if (errorMessage && !showError) {
      return { kind: "error" as const, text: errorMessage };
    }
    if (!writeDisabled && !(volumeSupported && volumePercent !== null)) {
      return { kind: "volume" as const, text: "Sin volumen" };
    }
    if (showAttribution) {
      return { kind: "attr" as const, text: "Spotify" };
    }
    return { kind: "empty" as const, text: "" };
  })();

  return (
    <div
      className={styles.stage}
      data-testid="now-playing-stage"
      data-transition={contentTransition}
    >
      <div className={styles.artworkPanel} data-testid="artwork-panel">
        <div className={styles.artworkHalo} aria-hidden="true" />
        <AlbumArtworkCard
          src={playback?.item?.artworkUrl ?? null}
          title={title}
          subtitle={artist}
          albumLabel={album}
          imageFit={imageFit}
        />
      </div>

      <section
        className={styles.panel}
        aria-label="Controles de reproducción"
        aria-live="polite"
        data-testid="now-playing-panel"
      >
        <div className={styles.panelGrid}>
          <div className={styles.eyebrowRow}>
            {!showOverlay && !showEmpty && !showError ? (
              <div className={styles.now}>
                Ahora suena
                {privateSession ? (
                  <span className={stateStyles.privateBadge}>Sesión privada</span>
                ) : null}
              </div>
            ) : (
              <div className={styles.now} aria-hidden="true">
                &nbsp;
              </div>
            )}
            {deviceSlot ? <div className={styles.deviceSlot}>{deviceSlot}</div> : null}
          </div>

          <div
            className={`${styles.metaBlock} ${contentTransition === "changing" ? styles.metaChanging : ""}`}
          >
            {showError ? (
              <PlaybackErrorState
                message={errorMessage ?? "Inténtalo de nuevo."}
                onRetry={onRetry}
              />
            ) : null}

            {showEmpty ? <NoActivePlayback /> : null}

            {showOverlay ? (
              <DockStatusPanel
                status={status}
                errorMessage={errorMessage}
                onRetry={onRetry}
              />
            ) : null}

            {!showOverlay && !showEmpty && !showError ? (
              <>
                <h1 className={styles.title} data-testid="track-title" title={title}>
                  {title}
                  {explicit ? (
                    <span className={stateStyles.privateBadge} title="Explícito">
                      E
                    </span>
                  ) : null}
                </h1>
                <p className={styles.artist} data-testid="track-artist" title={artist}>
                  {artist}
                </p>
                <p className={styles.albumLine} title={album ?? context ?? undefined}>
                  {album ?? context}
                </p>
              </>
            ) : null}
          </div>

          <div className={styles.timelineRow}>
            {!showOverlay && !showEmpty && !showError ? (
              <PlaybackProgress
                progressMs={playback?.progressMs ?? null}
                durationMs={playback?.item?.durationMs ?? null}
                disabled={!interactive || writeDisabled || !canSeek}
                pending={Boolean(pendingTypes?.has("seek"))}
                {...(!writeDisabled && !canSeek
                  ? { disabledReason: reasonBlocked ?? disallow }
                  : {})}
                onSeek={onSeek}
                {...(onSeekStart ? { onSeekStart } : {})}
                {...(onSeekChange ? { onSeekChange } : {})}
              />
            ) : null}
          </div>

          <div
            className={styles.statusRow}
            data-testid="player-status-row"
            aria-live="polite"
          >
            {!writeDisabled && volumeSupported && volumePercent !== null ? (
              <div className={styles.volumeInline} data-testid="volume-control">
                <Slider
                  id="dock-volume"
                  label="Volumen"
                  value={volumePercent}
                  min={0}
                  max={100}
                  step={1}
                  disabled={Boolean(commandsBlocked || pendingTypes?.has("volume"))}
                  onChange={(value) => {
                    onVolumeChange?.(value);
                    onVolumeCommit?.(value);
                  }}
                />
              </div>
            ) : null}
            {statusSignal.kind === "stale" ? (
              <span className={styles.staleInline} data-testid="stale-playback-badge">
                {statusSignal.text}
              </span>
            ) : null}
            {statusSignal.kind === "error" ? (
              <p
                className={styles.compactError}
                role="status"
                data-testid="command-error"
              >
                {statusSignal.text}
              </p>
            ) : null}
            {statusSignal.kind === "volume" ? (
              <span
                className={styles.volumeUnavailable}
                title={
                  volumeDisabledReason ?? "Este dispositivo no permite cambiar el volumen"
                }
                data-testid="volume-unavailable"
              >
                Sin volumen
              </span>
            ) : null}
            {statusSignal.kind === "rate" || statusSignal.kind === "pending" ? (
              <span
                className={styles.staleInline}
                data-testid={
                  statusSignal.kind === "rate"
                    ? "rate-limit-signal"
                    : "player-status-hint"
                }
              >
                {statusSignal.text}
              </span>
            ) : null}
            {statusSignal.kind === "attr" ? (
              <p className={styles.attribution}>
                {spotifyUrl ? (
                  <a
                    href={spotifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="spotify-content-link"
                  >
                    Spotify
                  </a>
                ) : (
                  "Spotify"
                )}
              </p>
            ) : null}
          </div>

          <div className={styles.controlsRow}>
            <PlaybackControls
              isPlaying={Boolean(playback?.isPlaying)}
              shuffle={Boolean(playback?.shuffle)}
              repeat={(playback?.repeat ?? "off") as RepeatMode}
              disabled={!interactive}
              writeDisabled={writeDisabled}
              pendingTypes={pendingTypes ?? new Set()}
              canPlayPause={writeDisabled ? true : canPlayPause}
              canSkipNext={writeDisabled ? true : canSkipNext}
              canSkipPrevious={writeDisabled ? true : canSkipPrevious}
              canShuffle={writeDisabled ? true : canShuffle}
              canRepeat={writeDisabled ? true : canRepeat}
              {...(previousAriaLabel ? { previousAriaLabel } : {})}
              {...(reasonBlocked || !canPlayPause
                ? { playPauseReason: reasonBlocked ?? disallow }
                : {})}
              {...(reasonBlocked
                ? { skipReason: reasonBlocked }
                : { skipReason: disallow })}
              {...(reasonBlocked
                ? { shuffleReason: reasonBlocked }
                : { shuffleReason: disallow })}
              {...(reasonBlocked
                ? { repeatReason: reasonBlocked }
                : { repeatReason: disallow })}
              voiceSupported={voiceSupported && !writeDisabled}
              voiceListening={voiceListening}
              hideVoice={!voiceSupported || writeDisabled}
              onTogglePlay={onTogglePlay}
              onPrevious={onPrevious}
              onNext={onNext}
              onToggleShuffle={onToggleShuffle}
              onCycleRepeat={onCycleRepeat}
              onVoiceSearch={onVoiceSearch}
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function resolveContextLabel(playback: PlaybackState | null): string {
  if (!playback) {
    return "Sin contexto";
  }
  if (playback.context?.type === "collection") {
    return playback.context.name ?? "Colección personal";
  }
  if (playback.item?.albumOrShowName && playback.context?.type === "playlist") {
    return `${playback.item.albumOrShowName} · Playlist`;
  }
  return playback.context?.name ?? playback.item?.albumOrShowName ?? "Sin contexto";
}
