# Sprint 5 — PWA Foundation

Estado: **PARTIAL**

Motivo: implementación completa en código + build/audit local + tests unitarios/e2e, pero **sin verificación en dispositivo móvil real** (Android/iPhone) en esta sesión. Criterio VERIFIED exige al menos un dispositivo móvil real.

---

## PWA Audit Before

| Área | Estado previo |
|---|---|
| Manifest | Sí — `public/manifest.webmanifest` (standalone, landscape, theme `#07090f`) |
| SW | Sí — `public/sw.js` mínimo (passthrough, sin precache de shell) |
| Icons | Sí — `icons/icon-192.png`, `icon-512.png`, apple-touch |
| Install | Parcial — sin `beforeinstallprompt` / UI Settings |
| Standalone | No — solo flags en Diagnostics |
| Fullscreen | No |
| Wake | No (solo feature flag en Diagnostics) |
| Orientation | Manifest landscape; sin lock en runtime |
| Update handling | No |

---

## Implementación

| Pieza | Detalle |
|---|---|
| Manifest | Generado por `vite-plugin-pwa` → `dist/manifest.webmanifest` |
| Service worker | Workbox `generateSW`, precache app shell (28 entries), `registerType: 'prompt'` |
| Install manager | `usePwaInstall` + `installManager` (`beforeinstallprompt` / `appinstalled`) |
| Display mode | `usePwaDisplayMode` + `detectDisplayMode` |
| Dock mode | `useDockMode` — fullscreen → landscape → wake lock (independientes) |
| Fullscreen | `useFullscreen` / `fullscreen.ts` |
| Wake lock | `useScreenWakeLock` + reacquire en `visibilitychange` |
| Orientation | `orientation.ts` — lock landscape con degradación silenciosa |
| Safe areas | `viewport-fit=cover` + `env(safe-area-inset-*)` en DockLayout/Settings |
| Update flow | Banner en Settings: “Nueva versión disponible” → [Actualizar] |
| Offline shell | Precache Workbox + `OfflineBanner` (“Sin conexión”) |

UI V1 del player **no** se modificó. Controles nuevos solo en **Settings**.

---

## Plataforma

| Plataforma | Estado |
|---|---|
| Chrome desktop | Código + build listos; installability depende de HTTPS/criterios Chromium en deploy |
| Android | **No verificado en dispositivo real** |
| Firefox | Feature detection; sin BIP → `desktop-manual` / uso normal |
| iOS/iPadOS | Flujo manual guiado en Settings; **no verificado en dispositivo real** |
| macOS | Mismo stack web; no forzar fullscreen al abrir |

---

## Manifest

- **name:** Desk Dock  
- **start_url:** `/`  
- **scope:** `/`  
- **display:** `standalone`  
- **orientation:** `landscape`  
- **icons:** 192 any, 512 any, 512 maskable (assets locales existentes)  
- **theme/background:** `#07090f`  
- **prefer_related_applications:** `false`

---

## Installability

- **beforeinstallprompt:** capturado y diferido; prompt solo tras CTA  
- **appinstalled:** limpia deferred + estado `installed`  
- **manual iOS:** instrucciones en Settings (`ios-manual`)  
- **installed detection:** `display-mode` + `navigator.standalone` + `appinstalled`

---

## Dock Mode

- **fullscreen:** sí, con user gesture; no auto al reload  
- **landscape:** intento de `screen.orientation.lock('landscape')`  
- **wake lock:** sí  
- **reacquire:** al volver a `visibilityState === 'visible'` si Modo Dock preferido  
- Preferencia: `localStorage` `desk-dock.pwa.dockModePreferred`  
- Reactivación: CTA “Reactivar modo Dock” si hace falta gesto

---

## Tests

| Check | Resultado |
|---|---|
| format | prettier aplicado en archivos PWA |
| lint | OK (0 errors) |
| typecheck | OK |
| vitest (`src/pwa`) | 16 passed |
| build | OK — SW + manifest generados |
| e2e `sprint5-pwa.spec.ts` | 4 passed |

---

## Real device

| Dispositivo | Resultado |
|---|---|
| Android | No probado |
| iOS | No probado |
| Desktop | Build + e2e Chromium local (no instalación PWA real en esta sesión) |

---

## Bundle

| | JS principal (gzip) | CSS (gzip) |
|---|---|---|
| Before | `index-*.js` ~148.02 kB | ~11.54 kB |
| After | `index-*.js` ~151.51 kB + `workbox-window` ~2.36 kB + `virtual_pwa-register` ~0.56 kB | ~11.72 kB |
| Delta | ~+3.5 kB gzip app + chunks PWA | ~+0.18 kB |

SW Workbox adicional en `dist/sw.js` + `dist/workbox-*.js` (precache ~682 KiB shell).

---

## OAuth / Spotify (nota, sin cambios de código)

No se modificó OAuth ni redirect URIs.  
**Pendiente documentar en dispositivo:** si el flujo de login en ventana `standalone` abre Safari/Chrome externo y vuelve al callback; posible diferencia vs pestaña normal. Sprint separado.

---

## Issues pendientes

1. Probar instalación real en **Android HTTPS** (launcher, sin barra URL, Modo Dock, wake lock, retorno de app).  
2. Probar **iOS** “Añadir a pantalla de inicio” + auth Spotify en standalone.  
3. Validar installability Chromium desktop en deploy HTTPS (no solo preview local).  
4. Confirmar update prompt end-to-end con dos builds consecutivos.  
5. Icon maskable reutiliza `icon-512` (ya existía); opcional mejorar safe-zone maskable.  
6. Sprint OAuth: redirect URIs / comportamiento standalone.

---

## Criterio final

**PARTIAL** — falta prueba en dispositivo móvil real para marcar VERIFIED.
