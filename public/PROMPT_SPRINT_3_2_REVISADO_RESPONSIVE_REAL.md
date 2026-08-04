# Desk Dock — Sprint 3.2 REVISADO

## Pulido final, corrección de errores residuales y rediseño responsive real

Actúa como desarrollador senior especializado en React, TypeScript, CSS responsive avanzado, Spotify Web API, sincronización de estado, accesibilidad y pruebas visuales E2E.

Continúa sobre el repositorio actual de **Desk Dock**.

Estado confirmado:

```text
Sprint 1 OAuth: VERIFIED real
Sprint 2 lectura playback/devices: VERIFIED real
Sprint 3 controles: PARTIAL funcional
Sprint 3.1 previous inteligente: funcional
Suite offline actual: verde
```

No avances a playlists, Me gusta, búsqueda ni voz.

Primero deja el reproductor actual:

- sin errores falsos;
- visualmente coherente;
- organizado;
- estable;
- realmente responsive;
- cercano al diseño ideal entregado por el usuario.

---

# 1. Referencias visuales obligatorias

El usuario entregó dos referencias:

## A. Diseño ideal

Características:

- fondo completo derivado visualmente de la carátula;
- carátula protagonista a la izquierda;
- panel de reproducción conectado visualmente a la carátula;
- glassmorphism;
- timeline larga y protagonista;
- controles centrados y ordenados;
- composición inmersiva;
- poco espacio muerto;
- aspecto premium.

## B. Estado horizontal actual

Problemas visibles:

- contenido general demasiado pequeño dentro del viewport;
- arte y panel no comparten una composición clara;
- artwork demasiado pequeño;
- panel demasiado ancho pero con contenido concentrado al centro;
- timeline muy corta;
- controles cerca del borde inferior;
- botón de dispositivo flotando sobre el panel;
- mensajes técnicos ocupando el centro;
- badge `Información desactualizada` colocado en el encabezado;
- error `Spotify devolvió una respuesta inválida` junto a contenido válido;
- exceso de espacios vacíos;
- elementos sin alineación común;
- diseño técnicamente “sin overflow”, pero no visualmente responsive;
- el fondo casi no refleja la carátula.

La ausencia de overflow por sí sola NO significa que el layout pase.

---

# 2. Objetivo del Sprint 3.2

Corregir tres grupos de problemas:

1. Estado y errores falsos.
2. Layout responsive y organización.
3. Apariencia ambiental cercana al diseño ideal.

El resultado debe sentirse diseñado para:

- escritorio;
- tablet;
- teléfono horizontal usado como dock;
- teléfono vertical.

No debe sentirse como una interfaz de escritorio reducida con CSS.

---

# 3. Causa probable del error falso tras comandos

El error aparece aunque:

- play/pause funciona;
- previous/restart funciona;
- Spotify refleja correctamente la acción;
- el estado real continúa disponible.

Audita especialmente el manejo de respuestas `204 No Content`.

Los endpoints de comandos del Player API devuelven normalmente `204` sin body.

## Regla crítica

Nunca intentar:

```ts
await response.json();
```

cuando:

```ts
response.status === 204
response.status === 205
Content-Length === 0
body vacío
```

Crear un helper seguro:

```ts
function responseHasBody(response: Response): boolean {
  if (response.status === 204 || response.status === 205) {
    return false;
  }

  const contentLength = response.headers.get("content-length");

  if (contentLength === "0") {
    return false;
  }

  return true;
}
```

Para comandos:

```ts
if (response.ok) {
  return;
}
```

No parsear JSON de éxito salvo que el endpoint lo requiera.

---

# 4. Separación estricta de errores

No mezclar:

```text
PlaybackError
PlayerCommandError
DevicesError
ProfileError
```

## Reglas

- Un `204` de comando exitoso no modifica `playbackError`.
- Un error de comando no se muestra como:
  `Spotify devolvió una respuesta inválida`.
- Un error de playback GET no se almacena en command state.
- Un request abortado no deja error.
- Una respuesta playback válida posterior limpia errores playback visibles.
- Una reconciliación correcta limpia errores de comando anteriores.
- Un error previo no sobrevive indefinidamente.

## Prioridad visual

Si existe metadata válida:

```text
1. Mostrar metadata
2. Mostrar como máximo un badge compacto stale
3. No mostrar error técnico largo
```

Si no existe metadata válida:

```text
Mostrar estado de error principal
```

No permitir simultáneamente:

```text
Información desactualizada
+
Spotify devolvió una respuesta inválida
+
metadata válida
```

Solo uno de estos estados puede ser visible según el caso.

---

# 5. Limpieza de estados exitosa

En cada `GET /me/player` válido:

```ts
setPlaybackError(null);
setLastVisibleError(null);
setPlaybackStatus("ready");
setIsStale(false);
```

En cada comando reconciliado:

```ts
clearCommandError();
clearOptimisticState();
```

Un success real debe borrar:

- `invalid_response`;
- `lastVisibleError`;
- error inline;
- badge stale anterior, si el estado ya está actualizado.

## Stale

Si existe último playback válido y un poll posterior falla:

- conservar datos;
- mostrar solo:

```text
Información desactualizada
```

- colocarlo dentro del panel, como badge pequeño;
- no ubicarlo junto al reloj global;
- no insertar texto rojo/naranjo largo.

## `invalid_response`

Mostrarlo únicamente cuando:

- no existe playback válido anterior;
- el body actual es realmente inválido;
- no hay información útil que representar.

---

# 6. Arquitectura visual nueva

Refactoriza el dock principal:

```text
DockShell
 ├── AmbientArtworkBackground
 ├── DockHeader
 └── NowPlayingStage
      ├── ArtworkHero
      └── PlayerHeroPanel
```

No usar:

- rails laterales;
- botones flotantes fuera del stage;
- tarjetas pequeñas desconectadas;
- posiciones absolutas para organizar el contenido principal;
- offsets mágicos;
- `transform: scale()` para adaptar;
- alturas basadas en contenido impredecible.

`position: absolute` solo se permite para:

- fondo ambiental;
- glows;
- decoraciones;
- overlays no interactivos.

---

# 7. Contenedor global

```css
.dock-shell {
  position: relative;
  min-height: 100svh;
  height: 100dvh;
  overflow: hidden;
  isolation: isolate;
}
```

En vertical móvil:

```css
@media (orientation: portrait) {
  .dock-shell {
    height: auto;
    min-height: 100dvh;
    overflow-x: hidden;
    overflow-y: auto;
  }
}
```

Usar safe areas:

```css
padding: max(12px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right))
  max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
```

No aplicar un borde global de debug en producción.

---

# 8. Encabezado compacto y estable

El header no debe empujar innecesariamente el reproductor.

```css
.dock-header {
  height: clamp(44px, 8dvh, 72px);
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: start;
}
```

Centro:

```text
Hora
Spotify Connect · Cuenta
```

Derecha:

```text
Ajustes
```

## Reglas

- `Información desactualizada` NO se muestra en el header.
- El header no crece al aparecer estados.
- El botón ajustes no flota sin relación.
- La hora reduce tamaño en pantallas bajas.
- En 640×360 el subtítulo de cuenta puede ocultarse.
- No ocupar más de 54 px de altura útil en landscape bajo.

---

# 9. NowPlayingStage responsive real

## Desktop grande — ancho ≥ 1100 px y alto > 600 px

```css
.now-playing-stage {
  width: min(1180px, calc(100vw - 64px));
  height: calc(100dvh - var(--header-height) - 32px);
  max-height: 650px;
  margin-inline: auto;
  display: grid;
  grid-template-columns:
    minmax(340px, 430px)
    minmax(500px, 1fr);
  align-items: center;
  gap: clamp(28px, 4vw, 64px);
}
```

Objetivo:

- stage centrado;
- artwork grande;
- panel grande;
- ambos cercanos;
- sin extremos vacíos;
- relación visual clara.

## Desktop/Tablet — 800 a 1099 px

```css
.now-playing-stage {
  width: min(960px, calc(100vw - 32px));
  height: calc(100dvh - var(--header-height) - 20px);
  display: grid;
  grid-template-columns:
    minmax(220px, 34vw)
    minmax(0, 1fr);
  gap: clamp(16px, 3vw, 32px);
  align-items: center;
}
```

## Landscape dock — altura ≤ 500 px

Este breakpoint es prioritario.

```css
@media (orientation: landscape) and (max-height: 500px) {
  .dock-shell {
    padding: 8px 12px;
  }

  .dock-header {
    height: 42px;
  }

  .now-playing-stage {
    width: min(100%, 980px);
    height: calc(100dvh - 58px);
    margin-inline: auto;
    display: grid;
    grid-template-columns:
      clamp(150px, 30vw, 260px)
      minmax(0, 1fr);
    gap: clamp(14px, 3vw, 26px);
    align-items: center;
  }
}
```

En `800 × 360`:

- artwork objetivo: 190–230 px;
- panel objetivo: 480–540 px de ancho;
- panel debe caber verticalmente;
- ningún control se corta;
- no hay scroll global;
- no hay textos largos;
- no hay badge en header;
- no hay funciones futuras.

En `640 × 360`:

- artwork objetivo: 150–180 px;
- tipografía compacta;
- album/contexto puede ocultarse;
- dispositivo se reduce a icono + nombre truncado;
- timeline conserva ancho útil;
- controles siguen en una fila;
- no usar escala global.

## Portrait — ancho ≤ 639 px

```css
.now-playing-stage {
  width: 100%;
  min-height: calc(100dvh - var(--header-height));
  display: grid;
  grid-template-columns: 1fr;
  grid-template-rows: auto auto;
  gap: 18px;
  align-content: start;
  padding-bottom: 24px;
}
```

- carátula centrada;
- panel debajo;
- scroll vertical natural;
- sin scroll horizontal;
- timeline full width;
- controles en una fila;
- secundarios abajo o dentro de menú.

---

# 10. ArtworkHero

## Foreground

La carátula principal:

- completa;
- `object-fit: contain`;
- sin distorsión;
- sin texto encima;
- con tamaño explícito;
- borde redondeado;
- sombra premium.

```css
.artwork-hero {
  width: 100%;
  aspect-ratio: 1;
  min-width: 0;
  align-self: center;
}
```

## Desktop

Máximo aproximado:

```css
width: min(100%, 430px);
```

## Landscape bajo

```css
width: min(100%, calc(100dvh - 96px));
max-width: 240px;
```

## Portrait

```css
width: min(72vw, 340px);
margin-inline: auto;
```

No incluir título debajo del artwork si ya está dentro del PlayerPanel.

---

# 11. Fondo con carátula visible

El usuario quiere que la carátula se perciba claramente detrás, como en la referencia ideal.

Implementa una capa decorativa independiente:

```text
AmbientArtworkBackground
```

## Capas

1. Copia ambiental de la artwork.
2. Blur amplio.
3. Scale leve para cubrir.
4. Overlay oscuro.
5. Gradientes por colores.
6. Vignette.

La carátula foreground permanece intacta.

Ejemplo conceptual:

```css
.ambient-artwork {
  position: absolute;
  inset: -8%;
  z-index: -3;
  background-image: var(--artwork-image);
  background-position: center;
  background-size: cover;
  filter: blur(42px) saturate(1.25);
  transform: scale(1.12);
  opacity: 0.42;
  transition:
    background-image 350ms ease,
    opacity 350ms ease;
}

.ambient-overlay {
  position: absolute;
  inset: 0;
  z-index: -2;
  background:
    radial-gradient(circle at 26% 46%, rgb(var(--art-primary) / 0.38), transparent 42%),
    radial-gradient(circle at 76% 42%, rgb(var(--art-secondary) / 0.24), transparent 46%),
    linear-gradient(135deg, rgb(8 7 15 / 0.62), rgb(4 12 18 / 0.8));
}

.ambient-vignette {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(
    to bottom,
    rgb(0 0 0 / 0.18),
    transparent 24%,
    transparent 72%,
    rgb(0 0 0 / 0.38)
  );
}
```

## Reglas

- `aria-hidden="true"`;
- `pointer-events: none`;
- nunca bloquear contenido;
- fallback grafito;
- transición suave entre canciones;
- mantener contraste AA;
- reducir opacidad en imágenes muy claras;
- respetar `prefers-reduced-motion`;
- no mover layout durante transición.

El resultado debe acercarse a la referencia: la artwork llena la atmósfera aunque la portada principal siga intacta.

---

# 12. PlayerHeroPanel

El panel debe ocupar su espacio de manera organizada.

```css
.player-hero-panel {
  width: 100%;
  min-width: 0;
  height: clamp(260px, 48dvh, 390px);
  display: grid;
  grid-template-rows:
    auto
    minmax(72px, auto)
    auto
    auto
    auto;
  padding: clamp(18px, 3vw, 34px);
  border-radius: clamp(24px, 3vw, 38px);
  overflow: visible;
}
```

En landscape bajo:

```css
.player-hero-panel {
  height: min(274px, calc(100dvh - 76px));
  padding: 14px 18px;
  border-radius: 24px;
  grid-template-rows:
    auto
    minmax(56px, auto)
    auto
    auto;
}
```

No cambiar el bounding box al cambiar canción.

No colocar controles por fuera del panel.

---

# 13. Organización interna del panel

## Fila superior

```text
AHORA SUENA                           [Dispositivo]
```

Usar:

```css
.player-top-row {
  display: grid;
  grid-template-columns: 1fr minmax(0, auto);
  align-items: start;
  gap: 12px;
}
```

El dispositivo:

- único;
- dentro del panel;
- ancho máximo;
- nombre truncado;
- no superpuesto sobre título;
- no flotando con posición absoluta.

```css
.device-trigger {
  max-width: min(230px, 36vw);
}
```

En landscape bajo:

```css
.device-trigger {
  max-width: 150px;
  height: 40px;
}
```

## Metadata

```css
.player-metadata {
  min-width: 0;
  display: grid;
  align-content: center;
  text-align: center;
}
```

Título:

- máximo 2 líneas desktop/portrait;
- 1 línea en landscape ≤500 px;
- no cambia altura externa;
- `line-clamp`.

Artista:

- 1 línea.

Álbum/show:

- 1 línea;
- ocultable en 640×360 si falta espacio.

---

# 14. Timeline de ancho completo

La barra actual es demasiado corta porque no usa todo el espacio disponible.

Implementar:

```css
.timeline-row {
  width: 100%;
  display: grid;
  grid-template-columns:
    minmax(38px, auto)
    minmax(0, 1fr)
    minmax(38px, auto);
  align-items: center;
  gap: clamp(8px, 1.5vw, 14px);
}

.timeline-track {
  width: 100%;
  min-width: 0;
}
```

No fijar la barra a 230px, 40%, `fit-content` ni un ancho arbitrario.

El slider debe ocupar:

```css
width: 100%;
```

## Criterios visuales

Desktop:

- timeline ocupa al menos 70% del ancho interior del panel.

Landscape 800×360:

- timeline ocupa al menos 65% del ancho interior.

Portrait:

- timeline ocupa todo el ancho disponible.

Los timestamps:

- alineados;
- tabular numbers;
- no empujan la barra.

```css
font-variant-numeric: tabular-nums;
```

---

# 15. Estado compacto

Crear una fila reservada:

```css
.player-status-row {
  min-height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
}
```

Aquí puede aparecer:

- `Información desactualizada`;
- `Sin volumen`;
- `Conectando…`;
- error compacto.

Nunca más de una señal visible a la vez.

No usar texto largo.

Prioridad:

```text
command pending
> rate limit
> stale
> volume unavailable
> nothing
```

El error técnico completo pertenece a Diagnostics.

---

# 16. Controles ordenados

```css
.player-controls-row {
  display: grid;
  grid-template-columns:
    minmax(44px, 1fr)
    52px
    68px
    52px
    minmax(44px, 1fr);
  align-items: center;
  justify-items: center;
  gap: clamp(8px, 1.5vw, 18px);
  width: min(100%, 520px);
  margin-inline: auto;
}
```

Orden:

```text
Shuffle
Previous
Play/Pause
Next
Repeat
```

## Reglas

- Play/Pause es el control principal.
- Previous/Next secundarios.
- Shuffle/Repeat terciarios.
- Ningún botón toca el borde inferior.
- No desplazar controles por mensajes.
- Targets mínimos 44×44.
- No escalar toda la fila.
- Voice no aparece todavía.
- Me gusta no aparece todavía.
- Queue no aparece todavía.

En landscape bajo:

```css
.player-controls-row {
  grid-template-columns: 44px 46px 58px 46px 44px;
  gap: 8px;
}
```

---

# 17. Layout de altura controlado

En pantallas bajas, define un presupuesto real:

## 800 × 360

```text
Padding superior/inferior total: 16 px
Header: 42 px
Stage disponible: ~294 px
Artwork: 200–220 px
Panel: 250–270 px
```

## 640 × 360

```text
Header: 38–42 px
Stage: ~294 px
Artwork: 150–175 px
Panel: 245–265 px
```

No permitir que:

- título;
- dispositivo;
- timeline;
- estado;
- controles;

superen la altura presupuestada.

Usar container queries o media queries por altura, no solo por ancho.

---

# 18. Breakpoints por altura

Agregar explícitamente:

```css
@media (max-height: 700px) { ... }
@media (max-height: 500px) and (orientation: landscape) { ... }
@media (max-height: 390px) and (orientation: landscape) { ... }
```

En `max-height: 390px`:

- esconder subtítulo de cuenta;
- reducir eyebrow;
- título a una línea;
- ocultar álbum/show;
- usar status solo como icono/tooltip cuando sea posible;
- reducir padding vertical;
- conservar timeline y controles.

No ocultar:

- título;
- artista;
- timeline;
- play/pause;
- previous;
- next.

---

# 19. Prueba de organización visual

No basta con comprobar overflow.

Agregar assertions E2E:

## Stage

- Artwork y panel comparten el mismo eje vertical.
- Gap entre artwork y panel dentro de rango:
  `12–72 px`.
- Stage centrado horizontalmente.
- Ningún elemento interactivo queda fuera de panel.
- Device trigger no se superpone con título.
- Controls row no se sale del panel.
- Timeline tiene ancho mínimo relativo al panel.

## Landscape

Para 800×360 y 640×360:

```text
playerPanel.bottom <= viewport.height - 8
artwork.bottom <= viewport.height - 8
controls.bottom <= playerPanel.bottom - 8
timeline.width >= playerPanel.contentWidth * 0.65
```

## Desktop

```text
timeline.width >= playerPanel.contentWidth * 0.70
```

## Portrait

- sin overflow horizontal;
- artwork centrada;
- panel ocupa ancho;
- timeline full width.

---

# 20. Capturas E2E obligatorias

Guardar como artefactos:

```text
artifacts/screenshots/
├── current-desktop-1365x663.png
├── current-desktop-1280x720.png
├── current-landscape-960x432.png
├── current-landscape-854x393.png
├── current-landscape-800x360.png
├── current-landscape-640x360.png
├── current-portrait-390x844.png
└── current-portrait-360x740.png
```

No marcar responsive como validado sin generar y revisar estas capturas.

Incluir rutas en el informe final.

---

# 21. Tests obligatorios

## Error/respuestas

1. command 204 no intenta parsear JSON.
2. command 204 no genera `invalid_response`.
3. command success no muta playbackError.
4. playback success limpia error previo.
5. stale no convive con invalid_response.
6. abort no deja estado visible.
7. error completo solo aparece sin metadata válida.

## Responsive

8. timeline ocupa ancho correcto.
9. device no se superpone.
10. panel mantiene bounding box.
11. controls permanecen dentro.
12. artwork y panel alineados.
13. 800×360 organizado.
14. 640×360 organizado.
15. 390×844 organizado.
16. fondo usa artwork actual.
17. cambio de artwork actualiza fondo.
18. no features futuras.

---

# 22. Prueba manual real

Repetir:

```text
Pause: PASA/FALLA
Play: PASA/FALLA
Previous restart: PASA/FALLA
Previous track: PASA/FALLA
Next: PASA/FALLA
Seek: PASA/FALLA
Error falso eliminado: PASA/FALLA
Badge stale correcto: PASA/FALLA
Timeline larga: PASA/FALLA
Fondo muestra la carátula: PASA/FALLA
Artwork/panel integrados: PASA/FALLA
Desktop: PASA/FALLA
960×432: PASA/FALLA
854×393: PASA/FALLA
800×360: PASA/FALLA
640×360: PASA/FALLA
390×844: PASA/FALLA
360×740: PASA/FALLA
```

---

# 23. Validación técnica

Ejecutar:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

Buscar parsing incorrecto:

```bash
git grep -n "response.json" -- src
git grep -n "invalid_response" -- src
git grep -n "Spotify devolvió una respuesta inválida" -- src
```

Buscar layout rígido sospechoso:

```bash
git grep -nE \
  "width: [0-9]{3}px|height: [0-9]{3}px|position: absolute|transform: scale" \
  -- src
```

No eliminar todos los valores fijos indiscriminadamente; revisar los que afecten al layout principal.

---

# 24. Informe final

```markdown
## Estado Sprint 3.2

VERIFIED | PARTIAL | BLOCKED

## Causa del error falso

- ...

## Manejo de 204

- ...

## Limpieza de estados

- ...

## Timeline

- ...

## Fondo ambiental con artwork

- ...

## Layout responsive

| Viewport   | Resultado | Scroll global | Superposición | Timeline |
| ---------- | --------- | ------------- | ------------- | -------- |
| 1365 × 663 |           |               |               |          |
| 1280 × 720 |           |               |               |          |
| 960 × 432  |           |               |               |          |
| 854 × 393  |           |               |               |          |
| 800 × 360  |           |               |               |          |
| 640 × 360  |           |               |               |          |
| 390 × 844  |           |               |               |          |
| 360 × 740  |           |               |               |          |

## Screenshots

- ...

## Pruebas

| Comando      | Resultado |
| ------------ | --------- |
| format:check |           |
| lint         |           |
| typecheck    |           |
| test         |           |
| build        |           |
| test:e2e     |           |

## Prueba manual

| Escenario             | Resultado |
| --------------------- | --------- |
| Error falso eliminado |           |
| Timeline              |           |
| Fondo con carátula    |           |
| Player organizado     |           |
| Desktop               |           |
| Landscape             |           |
| Portrait              |           |

## Diferencias

- ...
```

---

# 25. Condición de cierre

Sprint 3.2 no puede quedar `VERIFIED` solo porque:

- no hay overflow;
- las pruebas unitarias pasan;
- los controles funcionan.

También debe cumplir visualmente:

- organización;
- jerarquía;
- alineación;
- aprovechamiento del espacio;
- timeline amplia;
- fondo conectado a la artwork;
- experiencia coherente en horizontal.

No avanzar a Sprint 4 hasta que el usuario valide manualmente las capturas y el funcionamiento real.
