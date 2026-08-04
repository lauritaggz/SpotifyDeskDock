## Estado Sprint 3.2

PARTIAL

## Causa del error falso

- Tras un comando exitoso (p. ej. 204 / 200 sin JSON), el cliente intentaba parsear el body o un reconcile/poll fallido se propagaba como fallo del comando.
- Eso acababa en `invalid_json` / «Spotify devolvió una respuesta inválida» aunque el comando hubiera sido aceptado y hubiera metadata válida en pantalla.

## Manejo de 204

- Nuevo `responseHasBody()` y `requestEmpty()` dedicado a comandos: si `response.ok`, retorna sin leer ni parsear body.
- `requestJson` con `allowEmpty` solo trata body vacío → `null` (playback `none`); JSON corrupto sigue siendo `invalid_json`.
- Tests unitarios: 204/éxito no parsea; body no-JSON en éxito de comando no lanza.

## Limpieza de estados

- Éxito de comando limpia `lastError`.
- Reconcile/poll envuelto en try/catch: fallo de poll no invalida un comando ya aceptado.
- `mapCommandError`: `invalid_json`/`empty` en comando → mensaje genérico («No se pudo completar el comando»), no el texto de playback.
- Status row: un solo signal (pending > rate > stale > error > volume > attribution); stale fuera del header.

## Timeline

- Progress a ancho del panel (`1fr` / full width).
- E2E: en desktop ≥1100 px, timeline ≥65 % del ancho interno del panel; en landscape dock ≥60 %.

## Fondo ambiental con artwork

- `DockBackground` variant ambient: carátula blur + overlays + vignette (`data-testid="ambient-artwork"`).

## Layout responsive

| Viewport   | Resultado | Scroll global      | Superposición | Timeline |
| ---------- | --------- | ------------------ | ------------- | -------- |
| 1365 × 663 | OK (E2E)  | no                 | no            | ≥65 %    |
| 1280 × 720 | OK (E2E)  | no                 | no            | ≥65 %    |
| 960 × 432  | OK (E2E)  | no                 | no            | ≥60 %    |
| 854 × 393  | OK (E2E)  | no                 | no            | ≥60 %    |
| 800 × 360  | OK (E2E)  | no                 | no            | ≥60 %    |
| 640 × 360  | OK (E2E)  | no                 | no            | ≥60 %    |
| 390 × 844  | OK (E2E)  | portrait scroll OK | no            | —        |
| 360 × 740  | OK (E2E)  | portrait scroll OK | no            | —        |

## Screenshots

En `artifacts/screenshots/`:

- `current-desktop-1365x663.png`
- `current-desktop-1280x720.png`
- `current-landscape-960x432.png`
- `current-landscape-854x393.png`
- `current-landscape-800x360.png`
- `current-landscape-640x360.png`
- `current-portrait-390x844.png`
- `current-portrait-360x740.png`

## Pruebas

| Comando      | Resultado  |
| ------------ | ---------- |
| format:check | PASS       |
| lint         | PASS       |
| typecheck    | PASS       |
| test         | PASS (135) |
| build        | PASS       |
| test:e2e     | PASS (55)  |

## Prueba manual

| Escenario             | Resultado                               |
| --------------------- | --------------------------------------- |
| Error falso eliminado | Pendiente usuario (sesión Spotify real) |
| Timeline              | Pendiente usuario (revisar capturas)    |
| Fondo con carátula    | Pendiente usuario (revisar capturas)    |
| Player organizado     | Pendiente usuario (revisar capturas)    |
| Desktop               | Pendiente usuario                       |
| Landscape             | Pendiente usuario                       |
| Portrait              | Pendiente usuario                       |

## Diferencias

- Header compacto: badge de modo se mantiene visible (truncado) en landscape bajo; ya no se oculta por completo (rompía E2E y señal de sesión).
- Status/volumen inline en el panel; sin features Sprint 4 en modo Spotify.
- No se marca VERIFIED: falta validación visual/manual del usuario sobre capturas y sesión real.
- No avanzar a Sprint 4.
