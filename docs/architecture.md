# Arquitectura — Spotify Desk Dock

## Alcance del MVP

El MVP convierte un teléfono en un **control remoto visual** de Spotify Connect. No reproduce audio en el navegador.

- **Sprint 1:** OAuth PKCE + perfil (`GET /me`).
- **Sprint 2:** Lectura real de reproducción y dispositivos.
- **Sprint 3:** Controles reales + transferencia de dispositivo.
- **Sprint 4 (pendiente):** Playlists / Me gusta / búsqueda / voz.

## Módulos

| Módulo            | Responsabilidad                                           |
| ----------------- | --------------------------------------------------------- |
| `auth`            | PKCE, tokens, IndexedDB, AuthProvider                     |
| `spotify`         | `SpotifyApiClient` lectura + comandos Player              |
| `playback`        | PlaybackProvider, polling, progreso local                 |
| `devices`         | DevicesProvider, polling, popover                         |
| `player/commands` | Cola serializada, optimistic UI, `PlayerCommandsProvider` |
| `player`          | Dock visual (mock o Spotify)                              |

## Endpoints Sprint 3

| Método | Endpoint              | Comando                                   |
| ------ | --------------------- | ----------------------------------------- |
| PUT    | `/me/player/play`     | resume                                    |
| PUT    | `/me/player/pause`    | pause                                     |
| POST   | `/me/player/next`     | next                                      |
| POST   | `/me/player/previous` | previous                                  |
| PUT    | `/me/player/seek`     | seek                                      |
| PUT    | `/me/player/volume`   | volume                                    |
| PUT    | `/me/player/shuffle`  | shuffle                                   |
| PUT    | `/me/player/repeat`   | repeat                                    |
| PUT    | `/me/player`          | transfer (`device_ids: [id]`, sin `play`) |

Respuesta exitosa: **204**. No se parsea body.

## Cola de comandos

- Una operación crítica en vuelo (`PlayerCommandQueue`).
- Coalescing de seek/volume (solo el último valor pendiente).
- Next/previous: bloqueo mientras el mismo tipo está en vuelo.
- Debounce anti doble-tap en play/pause/shuffle/repeat/transfer.
- Al comando: pausar polling → ejecutar → optimistic → reconcile (≈300 ms + 1,2 s) → reanudar polling.
- Spotify prevalece al reconciliar; rollback si falla.

## Capabilities (`actions.disallows`)

Mapper produce `PlaybackCapabilities`. Controles deshabilitados explican el motivo (sin dispositivo, restringido, disallowed, rate limit, pending).

## Rate limit

`commandsBlockedUntil` tras 429; no se encolan acciones nuevas hasta el plazo. Polling respeta su propio Retry-After.

## Device IDs

Efímeros; no se persisten. Restricted / ID nulo / activo no transfieren.

## Sprint 3.1 — Estabilización UX

- Previous inteligente (`previousOrRestart`): >3 s → seek 0; ≤3 s → previous.
- PlayerPanel con altura fija; metadata con line-clamp.
- Un solo botón `aria-label="Dispositivos"` dentro del panel.
- Stage unificado artwork + controls; portrait habilitado.
- En Spotify: ocultos Me gusta / playlists / voz (Sprint 4).

## Sprint 3.2 — Responsive real + error falso

- Comandos (`requestEmpty`): éxito HTTP no parsea body; 204/body vacío no son `invalid_json`.
- Reconcile/poll fallido no marca un comando ya aceptado como error de comando.
- Separación: `PlayerCommandError` vs error de playback; mensaje de comando genérico si llega `invalid_json`/`empty`.
- Fondo ambiental: carátula blur + overlays (`DockBackground` / `ambient-artwork`).
- Layout: timeline ancha, status compacto, stage artwork+panel alineados; breakpoints desktop / landscape dock / portrait.
- Capturas E2E en `artifacts/screenshots/`.

Con Premium y dos dispositivos Connect disponibles:

1. Pause/resume desde Desk Dock → confirmar en Spotify Desktop.
2. Next/previous → metadata sin doble salto.
3. Seek al soltar → posición real.
4. Volumen (si soportado).
5. Shuffle/repeat.
6. Transfer entre dispositivos.
7. Cerrar Spotify en un device antes de transferir → mensaje y recuperación.

Registrar PASA/FALLA sin tokens ni headers.
