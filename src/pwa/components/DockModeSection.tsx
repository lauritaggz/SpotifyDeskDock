import type { CapabilityStatus } from "@/pwa/types";
import { useDockMode } from "@/pwa/useDockMode";
import styles from "@/settings/SettingsPage.module.css";

function statusLabel(status: CapabilityStatus | "unsupported"): string {
  switch (status) {
    case "active":
      return "✓ activa";
    case "preferred":
      return "○ preferida";
    case "unsupported":
    case "unavailable":
      return "— no compatible";
    case "inactive":
      return "Inactivo";
    default:
      return status;
  }
}

function fullscreenLabel(status: CapabilityStatus): string {
  if (status === "active") return "Activo";
  if (status === "unavailable") return "No disponible";
  return "Inactivo";
}

export function DockModeSection() {
  const dock = useDockMode();

  return (
    <section
      className={styles.card}
      aria-labelledby="dock-mode-heading"
      data-testid="dock-mode-section"
    >
      <h2 id="dock-mode-heading">Modo Dock</h2>
      <p className={styles.meta}>
        Experiencia inmersiva: pantalla completa, orientación horizontal y pantalla
        encendida cuando el navegador lo permita. Cada capacidad es independiente.
      </p>

      <dl className={styles.list} data-testid="dock-mode-capabilities">
        <div>
          <dt>Modo Dock</dt>
          <dd data-testid="dock-mode-status">{dock.active ? "✓ activo" : "Inactivo"}</dd>
        </div>
        <div>
          <dt>Pantalla completa</dt>
          <dd data-testid="dock-fullscreen-status">
            {fullscreenLabel(dock.capabilities.fullscreen)}
          </dd>
        </div>
        <div>
          <dt>Orientación horizontal</dt>
          <dd data-testid="dock-orientation-status">
            {statusLabel(dock.capabilities.orientation)}
          </dd>
        </div>
        <div>
          <dt>Pantalla encendida</dt>
          <dd data-testid="dock-wake-status">
            {statusLabel(dock.capabilities.wakeLock)}
          </dd>
        </div>
      </dl>

      {dock.needsUserGesture ? (
        <p className={styles.hint} data-testid="dock-reactivate-hint">
          Pulsa para reactivar el modo Dock (el navegador requiere un gesto para pantalla
          completa).
        </p>
      ) : null}

      {dock.active || dock.preferred ? (
        <div className={styles.actionsRow}>
          {dock.needsUserGesture ? (
            <button
              type="button"
              className={styles.button}
              data-testid="dock-mode-reactivate"
              onClick={() => {
                void dock.activate();
              }}
            >
              Reactivar modo Dock
            </button>
          ) : null}
          {dock.capabilities.fullscreen === "active" ? (
            <button
              type="button"
              className={styles.buttonSecondary}
              data-testid="dock-exit-fullscreen"
              onClick={() => {
                void dock.exitFullscreenOnly();
              }}
            >
              Salir de pantalla completa
            </button>
          ) : null}
          <button
            type="button"
            className={styles.buttonSecondary}
            data-testid="dock-mode-deactivate"
            onClick={() => {
              void dock.deactivate();
            }}
          >
            Desactivar
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={styles.button}
          data-testid="dock-mode-activate"
          onClick={() => {
            void dock.activate();
          }}
        >
          Activar modo Dock
        </button>
      )}
    </section>
  );
}
