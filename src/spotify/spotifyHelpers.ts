export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

/** True si la Response puede contener un body parseable. */
export function responseHasBody(response: Response): boolean {
  if (response.status === 204 || response.status === 205) {
    return false;
  }
  const contentLength = response.headers.get("content-length");
  if (contentLength === "0") {
    return false;
  }
  return true;
}

export function clampProgress(progressMs: number, durationMs: number): number {
  const duration = Math.max(0, durationMs);
  return clamp(progressMs, 0, duration);
}

export function clampVolume(volumePercent: number): number {
  return clamp(volumePercent, 0, 100);
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

export function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function pickLargestImageUrl(images: unknown): string | null {
  if (!Array.isArray(images) || images.length === 0) {
    return null;
  }
  let bestUrl: string | null = null;
  let bestArea = -1;
  for (const entry of images) {
    const record = asRecord(entry);
    if (!record) {
      continue;
    }
    const url = asString(record["url"]);
    if (!url) {
      continue;
    }
    const width = asNumber(record["width"]) ?? 0;
    const height = asNumber(record["height"]) ?? 0;
    const area = width * height;
    if (area >= bestArea) {
      bestArea = area;
      bestUrl = url;
    }
  }
  return bestUrl;
}

export function parseRetryAfterSeconds(
  header: string | null,
  fallbackSeconds = 30,
): number {
  if (!header) {
    return fallbackSeconds;
  }
  const asInt = Number.parseInt(header, 10);
  if (Number.isFinite(asInt) && asInt >= 0) {
    return asInt;
  }
  const dateMs = Date.parse(header);
  if (Number.isFinite(dateMs)) {
    return Math.max(0, Math.ceil((dateMs - Date.now()) / 1000));
  }
  return fallbackSeconds;
}

export function maskId(id: string | null | undefined): string | null {
  if (!id) {
    return null;
  }
  if (id.length <= 6) {
    return "***";
  }
  return `${id.slice(0, 3)}…${id.slice(-2)}`;
}
