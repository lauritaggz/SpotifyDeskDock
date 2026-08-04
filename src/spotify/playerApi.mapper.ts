import type { SpotifyDevice } from "@/devices/devices.types";
import type {
  PlaybackApiResult,
  PlaybackCapabilities,
  PlaybackContent,
  PlaybackContext,
  PlaybackItemType,
  PlaybackState,
  RepeatState,
} from "@/playback/playback.types";
import { DEFAULT_CAPABILITIES } from "@/playback/playback.types";
import {
  asBoolean,
  asNumber,
  asRecord,
  asString,
  clampProgress,
  clampVolume,
  pickLargestImageUrl,
} from "@/spotify/spotifyHelpers";

function parseItemType(value: unknown): PlaybackItemType {
  if (value === "track" || value === "episode") {
    return value;
  }
  return "unknown";
}

function parseRepeat(value: unknown): RepeatState {
  if (value === "off" || value === "track" || value === "context") {
    return value;
  }
  return "unknown";
}

function parseContextType(value: unknown): PlaybackContext["type"] {
  if (
    value === "playlist" ||
    value === "album" ||
    value === "artist" ||
    value === "show"
  ) {
    return value;
  }
  return "unknown";
}

function parseCreators(
  record: Record<string, unknown>,
  type: PlaybackItemType,
): string[] {
  if (type === "episode") {
    const show = asRecord(record["show"]);
    const publisher = asString(show?.["publisher"]);
    const showName = asString(show?.["name"]);
    if (publisher) {
      return [publisher];
    }
    if (showName) {
      return [showName];
    }
    return [];
  }

  const artists = record["artists"];
  if (!Array.isArray(artists)) {
    return [];
  }
  return artists
    .map((entry) => {
      const artist = asRecord(entry);
      return artist ? asString(artist["name"]) : null;
    })
    .filter((name): name is string => Boolean(name));
}

function mapContent(value: unknown): PlaybackContent | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }

  const type = parseItemType(record["type"]);
  const album = asRecord(record["album"]);
  const show = asRecord(record["show"]);
  const images =
    (Array.isArray(record["images"]) ? record["images"] : null) ??
    album?.["images"] ??
    show?.["images"] ??
    null;

  const durationRaw = asNumber(record["duration_ms"]) ?? 0;
  const durationMs = Math.max(0, durationRaw);
  const external = asRecord(record["external_urls"]);
  const title =
    asString(record["name"]) ??
    (type === "unknown" ? "Contenido de Spotify" : "Sin título");

  let secondaryText: string | null = null;
  if (type === "track") {
    secondaryText = asString(album?.["name"]);
  } else if (type === "episode") {
    secondaryText = asString(show?.["name"]);
  }

  return {
    id: asString(record["id"]),
    uri: asString(record["uri"]),
    type,
    title,
    creators: parseCreators(record, type),
    secondaryText,
    artworkUrl: pickLargestImageUrl(images),
    durationMs,
    explicit: asBoolean(record["explicit"]),
    spotifyUrl: asString(external?.["spotify"]),
  };
}

export function mapSpotifyDevice(value: unknown): SpotifyDevice | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }
  const name = asString(record["name"]);
  if (!name) {
    return null;
  }

  const volumeRaw = asNumber(record["volume_percent"]);
  return {
    id: asString(record["id"]),
    name,
    type: asString(record["type"]) ?? "unknown",
    isActive: asBoolean(record["is_active"]),
    isPrivateSession: asBoolean(record["is_private_session"]),
    isRestricted: asBoolean(record["is_restricted"]),
    volumePercent: volumeRaw === null ? null : clampVolume(volumeRaw),
    supportsVolume: asBoolean(record["supports_volume"], volumeRaw !== null),
  };
}

export function mapSpotifyDevices(value: unknown): SpotifyDevice[] {
  const record = asRecord(value);
  const list = Array.isArray(value)
    ? value
    : Array.isArray(record?.["devices"])
      ? record["devices"]
      : [];

  return list
    .map((entry) => mapSpotifyDevice(entry))
    .filter((device): device is SpotifyDevice => device !== null);
}

function mapContext(value: unknown): PlaybackContext | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }
  const external = asRecord(record["external_urls"]);
  return {
    type: parseContextType(record["type"]),
    uri: asString(record["uri"]),
    spotifyUrl: asString(external?.["spotify"]),
  };
}

function mapCapabilities(value: unknown): PlaybackCapabilities {
  const actions = asRecord(value);
  const disallows = asRecord(actions?.["disallows"]);
  const isDisallowed = (key: string): boolean =>
    disallows !== null && disallows[key] === true;

  return {
    canPause: !isDisallowed("pausing"),
    canResume: !isDisallowed("resuming"),
    canSeek: !isDisallowed("seeking"),
    canSkipNext: !isDisallowed("skipping_next"),
    canSkipPrevious: !isDisallowed("skipping_prev"),
    canToggleShuffle: !isDisallowed("toggling_shuffle"),
    canRepeatContext: !isDisallowed("toggling_repeat_context"),
    canRepeatTrack: !isDisallowed("toggling_repeat_track"),
    canTransfer: !isDisallowed("transferring_playback"),
  };
}

/**
 * Mapea payload de GET /me/player a modelo interno.
 * Tolera campos incompletos; no inventa nombres de playlist.
 */
export function mapPlaybackState(
  value: unknown,
  receivedAt = Date.now(),
): PlaybackState | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }

  const content = mapContent(record["item"]);
  const durationMs = content?.durationMs ?? 0;
  const progressRaw = asNumber(record["progress_ms"]);
  const progressMs = progressRaw === null ? null : clampProgress(progressRaw, durationMs);
  const device = mapSpotifyDevice(record["device"]);
  const capabilities =
    record["actions"] !== undefined
      ? mapCapabilities(record["actions"])
      : { ...DEFAULT_CAPABILITIES };

  return {
    content,
    device,
    context: mapContext(record["context"]),
    progressMs,
    isPlaying: asBoolean(record["is_playing"]),
    shuffle: asBoolean(record["shuffle_state"]),
    repeat: parseRepeat(record["repeat_state"]),
    serverTimestamp: asNumber(record["timestamp"]),
    receivedAt,
    privateSession: device?.isPrivateSession ?? asBoolean(record["is_private_session"]),
    capabilities,
  };
}

export function mapPlaybackApiPayload(
  value: unknown,
  receivedAt = Date.now(),
): PlaybackApiResult {
  if (value === null || value === undefined) {
    return { kind: "none" };
  }
  const playback = mapPlaybackState(value, receivedAt);
  if (!playback) {
    return { kind: "none" };
  }
  return { kind: "active", playback };
}
