# Spotify Desk Dock

PWA horizontal para convertir un celular Android antiguo en un panel táctil dedicado al control de Spotify Connect.

**Estado actual: Sprint 3.2 — Responsive real + corrección de error falso (PARTIAL hasta validación manual).**

> Proyecto independiente. No afiliado ni respaldado por Spotify.

## Stack

- React 19 + TypeScript (estricto)
- Vite 6
- React Router 7
- Vitest + Testing Library + MSW
- Playwright
- ESLint + Prettier
- CSS Modules + variables CSS

## Requisitos previos

- Node.js 22+
- npm 10+

## Instalación

```bash
npm install
cp .env.example .env
```

## Variables de entorno

| Variable                        | Descripción                                           |
| ------------------------------- | ----------------------------------------------------- |
| `VITE_APP_ENV`                  | `development` \| `staging` \| `production`            |
| `VITE_DATA_MODE`                | `mock` (demo) o `spotify` (OAuth real)                |
| `VITE_SPOTIFY_CLIENT_ID`        | Client ID público (obligatorio en modo spotify)       |
| `VITE_SPOTIFY_REDIRECT_URI`     | Exactamente la URI registrada en el Dashboard         |
| `VITE_SPOTIFY_POST_LOGOUT_PATH` | Ruta interna tras logout (`/` por defecto)            |
| `VITE_ENABLE_MOCKS`             | Compatibilidad: si no hay `DATA_MODE`, deriva el modo |
| `VITE_ENABLE_DEBUG_PANEL`       | Panel de escenarios mock (solo DEV)                   |
| `VITE_MOCK_SCENARIO`            | Escenario inicial del dock mock                       |

**Nunca** definas un Client Secret en el frontend ni en variables `VITE_*`.

## Configurar Spotify Developer

1. Inicia sesión en [Spotify for Developers](https://developer.spotify.com/dashboard).
2. Crea una aplicación para **Web API**.
3. Copia **únicamente el Client ID** (no el Client Secret).
4. En Redirect URIs registra **exactamente**:

   `http://127.0.0.1:5173/callback`

5. **No** registres `http://localhost:5173/callback`.
6. En Development Mode, añade tus cuentas de prueba en **Users Management** cuando Spotify lo exija.
7. Crea `.env` desde `.env.example` y configura:

```bash
VITE_DATA_MODE=spotify
VITE_SPOTIFY_CLIENT_ID=TU_CLIENT_ID
VITE_SPOTIFY_REDIRECT_URI=http://127.0.0.1:5173/callback
```

8. Levanta Vite en loopback (por defecto escucha `127.0.0.1`):

```bash
npm run dev
```

9. Abre `http://127.0.0.1:5173` (no `localhost`) y usa **Conectar con Spotify**.

### Producción

- Sirve la app por **HTTPS**.
- Registra la redirect URI HTTPS exacta en el Dashboard (debe coincidir carácter a carácter).
- Define las mismas variables en el entorno de build/hosting.
- Vuelve a autorizar la app si cambias Client ID o redirect.

## Comandos

```bash
npm run dev          # http://127.0.0.1:5173
npm run dev:lan      # accesible en la red local (OAuth requiere URI registrada)
npm run build
npm run preview
npm run lint
npm run typecheck
npm run format
npm run format:check
npm run test
npm run test:e2e
```

## Modo demostración

Con `VITE_DATA_MODE=mock` (por defecto):

1. No hace falta Client ID.
2. El dock y los controles usan datos simulados.
3. En Ajustes, la cuenta indica **Modo demostración**.

## Modo Spotify (Sprint 3)

Con `VITE_DATA_MODE=spotify` y sesión iniciada:

- Lectura real de playback/devices (Sprint 2).
- Controles reales: play/pause, next/previous, seek, volumen, shuffle, repeat.
- Transferencia a otro dispositivo Connect.
- Cola serializada, optimistic UI + reconcile; Spotify es la fuente de verdad.
- Playlists / Me gusta / voz siguen deshabilitados (Sprint 4).

### Prueba manual real

Ver checklist en [docs/architecture.md](docs/architecture.md).

## Cómo ejecutar pruebas

```bash
npm run test
npx playwright install chromium   # solo la primera vez
npm run test:e2e
```

Todas las pruebas son offline (MSW / mocks). No navegan al dominio real de Spotify.

## Estructura del proyecto

```text
src/
  app/           # App, router, SpotifyCallbackPage
  auth/          # PKCE, tokens, AuthProvider, UI cuenta
  spotify/       # ApiClient /me + player lectura/comandos
  playback/      # PlaybackProvider, polling, progreso
  devices/       # DevicesProvider + popover
  player/        # Dock visual + cola de comandos
  settings/      # /settings
  pages/         # diagnóstico
tests/e2e/       # Playwright
docs/            # especificación y arquitectura
```

## Limitaciones actuales

- Sin playlists / Me gusta / búsqueda / voz reales
- Sin Web Playback SDK / audio local
- Tokens en IndexedDB (riesgo XSS documentado en arquitectura)

## Pendiente para Sprint 4

- Playlists reales, Me gusta, búsqueda y voz

## Documentación adicional

- [Especificación v1.0](docs/Spotify_Desk_Dock_Especificacion_v1.0.pdf)
- [Arquitectura](docs/architecture.md)
