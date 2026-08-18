# Sprint 5.1 — Real Device Validation Checklist (Android)

Usar Diagnostics (`/diagnostics`) para copiar `pwa.*` y `dock.*` en cada paso.
No modificar redirect URIs ni Client ID en esta validación.

## Device metadata

- Android device: _______________
- OS: _______________
- Browser: Chrome / _______________
- Deployment URL (HTTPS): _______________
- Date: _______________

---

## 1. Browser (HTTPS)

- [ ] HTTPS carga
- [ ] Spotify funciona (modo spotify)

## 2. Install

- [ ] `pwa.installPromptAvailable` = Sí (o menú Chrome “Instalar app”)
- [ ] instalación completa
- [ ] icono en launcher
- [ ] abre sin barra URL
- [ ] `pwa.displayMode` = `standalone`
- [ ] `pwa.installed` = Sí

## 3. UI

- [ ] landscape correcto
- [ ] viewport usable (p. ej. ~800×360 o el real del dock)
- [ ] sin overflow
- [ ] safe areas OK (notch / gesture bar)
- [ ] UI V1 intacta (sin rediseño)

## 4. Spotify (dentro de la PWA)

- [ ] sesión restore
- [ ] Play
- [ ] Pause
- [ ] Previous
- [ ] Next
- [ ] Seek
- [ ] Heart
- [ ] Library
- [ ] Devices

## 5. Dock Mode (capacidades independientes)

Registrar cada una por separado (NO todo-o-nada):

| Capacidad | Resultado | Notas |
|---|---|---|
| Fullscreen | YES / NO / N/A | `dock.fullscreenActive` |
| Landscape lock | YES / NO / N/A | muchos Android no permiten lock |
| Wake Lock | YES / NO / N/A | `dock.wakeLockActive` |

- [ ] Activar modo Dock desde Settings
- [ ] Pantalla no duerme 5–10 min (prueba física)

## 6. Lifecycle

- [ ] Cambiar a otra app ~30 s
- [ ] Volver a Desk Dock
- [ ] Wake lock reacquired (`dock.wakeLockActive` = Sí si preferred)
- [ ] Spotify state se actualiza
- [ ] Sin duplicación de commands (`commandQueueLength` estable)

## 7. Restart

- [ ] Cerrar PWA
- [ ] Reabrir desde icono
- [ ] `dock.dockModePreferred` preservado
- [ ] Sesión Spotify preservada (si aplica)

## 8. OAuth desde PWA instalada (obligatorio)

Desde PWA **sin sesión**:

1. Conectar Spotify  
2. Completar OAuth  
3. Observar callback  

| Campo | Valor |
|---|---|
| OAuth launched in | browser / PWA / external |
| Callback opened in | browser / PWA / unknown |
| Final display mode | browser / standalone |
| Session restored | yes / no |

**Nota:** Si OAuth vuelve al browser pero la sesión se completa, documentarlo. No cambiar redirect URI en 5.1.

## 9. Offline shell

- [ ] Primera carga online
- [ ] Segunda carga / reload
- [ ] Abrir tras cerrar
- [ ] Airplane mode / sin red: shell abre + banner “Sin conexión”
- [ ] No muestra playback antiguo como actual

## 10. Update flow

- [ ] Deploy versión A → instalar/abrir
- [ ] Deploy versión B (cambio mínimo)
- [ ] Settings muestra “Nueva versión disponible”
- [ ] **No** recarga sola
- [ ] Pulsar Actualizar → versión nueva, sin loop

---

## Pass criteria (VERIFIED)

Solo marcar VERIFIED si:

1. instalación real funciona  
2. standalone real funciona  
3. Spotify funciona dentro de la PWA  
4. Wake Lock validado físicamente  
5. lifecycle OK  
6. sin regresiones funcionales  

Si falta dispositivo o algún ítem crítico: **PARTIAL**.
