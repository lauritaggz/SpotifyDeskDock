import type { SpotifyMeResponse, SpotifyUserProfile } from "@/spotify/profile.types";

function asString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export function mapSpotifyProfile(raw: SpotifyMeResponse): SpotifyUserProfile {
  const id = asString(raw.account_id) ?? asString(raw.id);
  if (!id) {
    throw new Error("Perfil de Spotify sin id");
  }

  let imageUrl: string | null = null;
  if (Array.isArray(raw.images) && raw.images.length > 0) {
    const first = raw.images[0];
    if (first && typeof first === "object" && "url" in first) {
      imageUrl = asString((first as { url: unknown }).url);
    }
  }

  let externalUrl: string | null = null;
  if (raw.external_urls && typeof raw.external_urls === "object") {
    externalUrl = asString((raw.external_urls as { spotify?: unknown }).spotify);
  }

  return {
    id,
    displayName: asString(raw.display_name),
    product: asString(raw.product),
    country: asString(raw.country),
    imageUrl,
    externalUrl,
  };
}
