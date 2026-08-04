import type {
  DeviceType,
  PlaybackArtist,
  PlaybackItem,
  PlaybackItemType,
  PlaybackState,
  RepeatMode,
  SpotifyDevice,
} from "@/spotify/types";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function parseItemType(value: unknown): PlaybackItemType {
  if (value === "track" || value === "episode" || value === "unknown") {
    return value;
  }
  return "unknown";
}

function parseRepeat(value: unknown): RepeatMode {
  if (value === "off" || value === "context" || value === "track") {
    return value;
  }
  return "off";
}

function parseDeviceType(value: unknown): DeviceType {
  if (
    value === "computer" ||
    value === "smartphone" ||
    value === "speaker" ||
    value === "tv" ||
    value === "unknown"
  ) {
    return value;
  }
  return "unknown";
}

function parseArtists(value: unknown): PlaybackArtist[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((entry) => {
      const record = asRecord(entry);
      if (!record) {
        return null;
      }
      const name = asString(record["name"]);
      if (!name) {
        return null;
      }
      return {
        id: asString(record["id"]),
        name,
      };
    })
    .filter((artist): artist is PlaybackArtist => artist !== null);
}

export function parseDevice(value: unknown): SpotifyDevice | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }

  const name = asString(record["name"]);
  if (!name) {
    return null;
  }

  return {
    id: asString(record["id"]),
    name,
    type: parseDeviceType(record["type"]),
    volumePercent: asNumber(record["volume_percent"] ?? record["volumePercent"]),
    isActive: asBoolean(record["is_active"] ?? record["isActive"]),
    isRestricted: asBoolean(record["is_restricted"] ?? record["isRestricted"]),
    supportsVolume: asBoolean(
      record["supports_volume"] ?? record["supportsVolume"],
      true,
    ),
  };
}

export function parsePlaybackItem(value: unknown): PlaybackItem | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }

  return {
    id: asString(record["id"]),
    uri: asString(record["uri"]),
    type: parseItemType(record["type"]),
    title: asString(record["name"] ?? record["title"]),
    artists: parseArtists(record["artists"]),
    albumOrShowName:
      asString(asRecord(record["album"])?.["name"]) ??
      asString(asRecord(record["show"])?.["name"]) ??
      asString(record["albumOrShowName"]),
    artworkUrl:
      asString(
        (asRecord(record["album"])?.["images"] as unknown[] | undefined)?.[0] !==
          undefined
          ? asRecord((asRecord(record["album"])?.["images"] as unknown[])[0])?.["url"]
          : undefined,
      ) ?? asString(record["artworkUrl"]),
    durationMs: asNumber(record["duration_ms"] ?? record["durationMs"]),
  };
}

/**
 * Parsing defensivo de payloads similares a Spotify Web API.
 * Tolera campos nulos, ausentes o con formas incompletas.
 */
export function parsePlaybackState(value: unknown): PlaybackState | null {
  if (value === null || value === undefined) {
    return null;
  }

  const record = asRecord(value);
  if (!record) {
    return null;
  }

  const itemRaw = record["item"] ?? record["currently_playing"] ?? null;
  const deviceRaw = record["device"] ?? null;
  const contextRaw = asRecord(record["context"]);

  return {
    isPlaying: asBoolean(record["is_playing"] ?? record["isPlaying"]),
    progressMs: asNumber(record["progress_ms"] ?? record["progressMs"]),
    shuffle: asBoolean(record["shuffle_state"] ?? record["shuffle"]),
    repeat: parseRepeat(record["repeat_state"] ?? record["repeat"]),
    item: parsePlaybackItem(itemRaw),
    context: contextRaw
      ? {
          type: asString(contextRaw["type"]),
          uri: asString(contextRaw["uri"]),
          name: asString(contextRaw["name"]),
        }
      : null,
    device: parseDevice(deviceRaw),
    timestamp: asNumber(record["timestamp"]) ?? Date.now(),
  };
}

export function parseDeviceList(value: unknown): SpotifyDevice[] {
  const record = asRecord(value);
  const list = Array.isArray(value)
    ? value
    : Array.isArray(record?.["devices"])
      ? record["devices"]
      : [];

  return list
    .map((entry) => parseDevice(entry))
    .filter((device): device is SpotifyDevice => device !== null);
}
