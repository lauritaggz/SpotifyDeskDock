/**
 * Scopes OAuth del MVP Desk Dock.
 * Se solicitan de una vez para no re-autorizar en cada sprint.
 */
export const SPOTIFY_SCOPES = [
  "user-read-private",
  "user-read-playback-state",
  "user-read-currently-playing",
  "user-modify-playback-state",
  "playlist-read-private",
  "playlist-read-collaborative",
  "user-library-read",
] as const;

export type SpotifyScope = (typeof SPOTIFY_SCOPES)[number];

export const SPOTIFY_SCOPE_DESCRIPTIONS: Record<SpotifyScope, string> = {
  "user-read-private": "Ver tu perfil básico de Spotify",
  "user-read-playback-state": "Ver qué se está reproduciendo y en qué dispositivo",
  "user-read-currently-playing": "Ver la canción o episodio actual",
  "user-modify-playback-state": "Controlar reproducción (play, pausa, volumen, etc.)",
  "playlist-read-private": "Leer tus playlists privadas",
  "playlist-read-collaborative": "Leer playlists colaborativas",
  "user-library-read": "Leer tu biblioteca (p. ej. Me gusta)",
};

export function scopesAsParam(scopes: readonly string[] = SPOTIFY_SCOPES): string {
  return scopes.join(" ");
}

export function parseScopeString(scope: string | undefined): string[] {
  if (!scope?.trim()) {
    return [];
  }
  return scope
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function describeScopes(
  scopes: readonly string[],
): { id: string; label: string }[] {
  return scopes.map((id) => ({
    id,
    label:
      id in SPOTIFY_SCOPE_DESCRIPTIONS
        ? SPOTIFY_SCOPE_DESCRIPTIONS[id as SpotifyScope]
        : id,
  }));
}
