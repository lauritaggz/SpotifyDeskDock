export interface SpotifyUserProfile {
  id: string;
  displayName: string | null;
  product: string | null;
  country: string | null;
  imageUrl: string | null;
  externalUrl: string | null;
}

/** Respuesta cruda de GET /v1/me (campos usados). */
export interface SpotifyMeResponse {
  account_id?: unknown;
  id?: unknown;
  display_name?: unknown;
  product?: unknown;
  country?: unknown;
  images?: unknown;
  external_urls?: unknown;
}
