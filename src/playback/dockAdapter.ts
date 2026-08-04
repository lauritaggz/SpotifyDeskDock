import type { SpotifyDevice as DomainDevice } from "@/devices/devices.types";
import type {
  PlaybackState as DomainPlayback,
  RepeatState,
} from "@/playback/playback.types";
import type {
  DeviceType,
  PlaybackState as DockPlayback,
  RepeatMode,
  SpotifyDevice as DockDevice,
} from "@/spotify/types";

function toDeviceType(type: string): DeviceType {
  const lower = type.toLowerCase();
  if (
    lower === "computer" ||
    lower === "smartphone" ||
    lower === "speaker" ||
    lower === "tv"
  ) {
    return lower;
  }
  return "unknown";
}

function toRepeatMode(repeat: RepeatState): RepeatMode {
  if (repeat === "off" || repeat === "track" || repeat === "context") {
    return repeat;
  }
  return "off";
}

export function toDockDevice(device: DomainDevice): DockDevice {
  return {
    id: device.id,
    name: device.name,
    type: toDeviceType(device.type),
    volumePercent: device.volumePercent,
    isActive: device.isActive,
    isRestricted: device.isRestricted,
    supportsVolume: device.supportsVolume,
    isPrivateSession: device.isPrivateSession,
  };
}

export function toDockDevices(devices: DomainDevice[]): DockDevice[] {
  return devices.map(toDockDevice);
}

/** Adapta el modelo Sprint 2 al shape que consume PlayerDock. */
export function toDockPlayback(playback: DomainPlayback): DockPlayback {
  const content = playback.content;
  return {
    isPlaying: playback.isPlaying,
    progressMs: playback.progressMs,
    shuffle: playback.shuffle,
    repeat: toRepeatMode(playback.repeat),
    item: content
      ? {
          id: content.id,
          uri: content.uri,
          type: content.type,
          title: content.title,
          artists: content.creators.map((name) => ({ id: null, name })),
          albumOrShowName: content.secondaryText,
          artworkUrl: content.artworkUrl,
          durationMs: content.durationMs,
        }
      : null,
    context: playback.context
      ? {
          type: playback.context.type,
          uri: playback.context.uri,
          name: null,
        }
      : null,
    device: playback.device ? toDockDevice(playback.device) : null,
    timestamp: playback.receivedAt,
  };
}
