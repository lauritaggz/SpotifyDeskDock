# Sprint 5.1 — Real Device Validation

Estado: **PARTIAL**

Motivo: hardening + checklist + Diagnostics PWA listos; **no se ejecutó validación en Android real ni deployment HTTPS público en esta sesión**. VERIFIED requiere dispositivo real.

---

## Production build audit (local `npm run build`)

| Check | Resultado |
|---|---|
| `dist/manifest.webmanifest` | OK |
| `dist/sw.js` + Workbox | OK (generateSW, precache shell) |
| icons 192 / 512 / apple-touch | OK (`dist/icons/…`) |
| `start_url` | `/` |
| `scope` | `/` |
| `display` | `standalone` |
| `orientation` | `landscape` |
| Rutas de assets a localhost | **No** en manifest/icons/start_url |
| `127.0.0.1` en `index.html` CSP `connect-src` | Presente solo para preview local OAuth/dev — **no** es URL de assets PWA |
| Cache Spotify privadas en SW | No detectado (`api.spotify` / `accounts.spotify` ausentes en SW) |

**Pendiente en deploy HTTPS real:** repetir la misma auditoría contra la URL pública (DevTools → Application).

---

## Implementación 5.1 (hardening de diagnóstico)

- Diagnostics ahora expone (sin secretos):
  - **PWA:** `displayMode`, `installed`, `installPromptAvailable`, `serviceWorkerState`, `serviceWorkerVersion`, `online`
  - **Dock Mode:** `fullscreenSupported/Active`, `orientationSupported`, `wakeLockSupported/Active`, `dockModePreferred`
- Store compartido de install prompt + registry de wake lock para lectura fiable
- Checklist manual: `artifacts/SPRINT_5_1_ANDROID_CHECKLIST.md`
- Tests: `src/pwa/pwaDiagnostics.test.ts`

**No se tocó:** UI V1, Ambient, Liquid Glass, playback, Library, Devices, OAuth, Client ID.

---

## Android device

| Campo | Valor |
|---|---|
| Android device | *no ejecutado* |
| OS | — |
| Browser | — |

## Validation matrix (esta sesión)

| Área | Estado |
|---|---|
| Install | PENDING (sin dispositivo) |
| Standalone | PENDING |
| Spotify in PWA | PENDING |
| OAuth standalone | PENDING — ver plantilla abajo |
| Fullscreen | PENDING (independiente) |
| Landscape | PENDING (independiente; lock suele fallar en Android) |
| Wake Lock | PENDING (prueba física 10 min) |
| Wake Lock reacquire | PENDING |
| Offline shell | Code path OK; PENDING en device |
| Update flow | PENDING (deploy A→B) |

---

## OAuth standalone (plantilla — obligatorio en device)

| Campo | Valor |
|---|---|
| OAuth launched in | _browser / PWA / external_ |
| Callback opened in | _browser / PWA / unknown_ |
| Final display mode | _browser / standalone_ |
| Session restored | _yes / no_ |

**Política 5.1:** no modificar redirect URI. Si OAuth vuelve al browser pero la sesión se completa, documentar y decidir blocker vs no-blocker antes de VERIFIED.

---

## Wake Lock físico (plantilla)

| Campo | Valor |
|---|---|
| screen stayed awake (10 min) | _yes / no_ |
| wakeLock active before | _yes / no_ |
| wakeLock active after | _yes / no_ |
| reacquired tras ~30 s otra app | _yes / no_ |

---

## Issues

1. Sin dispositivo Android real → no se puede marcar VERIFIED.  
2. Sin URL HTTPS de producción conocida en el repo → audit de deploy público pendiente.  
3. OAuth en standalone: riesgo conocido (callback puede abrir Chrome externo); requiere prueba obligatoria del checklist.  
4. `orientation.lock` en muchos Android Chrome no está disponible → resultado esperado `NO` sin fallar Modo Dock.

---

## Cómo completar VERIFIED

1. Publicar build HTTPS.  
2. Seguir `artifacts/SPRINT_5_1_ANDROID_CHECKLIST.md`.  
3. Pegar resultados de Diagnostics (`Copiar diagnóstico seguro` → sección `pwa`).  
4. Completar tablas OAuth + Wake Lock físicas.  
5. Actualizar este informe a **VERIFIED** solo si pasan los criterios finales.

---

## Tests locales 5.1

| Check | Resultado |
|---|---|
| typecheck | OK |
| vitest `src/pwa` | 18 passed |
| build PWA | OK |
