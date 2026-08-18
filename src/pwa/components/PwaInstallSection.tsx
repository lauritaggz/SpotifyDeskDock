import { usePwaInstall } from "@/pwa/usePwaInstall";
import { usePwaUpdate } from "@/pwa/usePwaUpdate";
import styles from "@/settings/SettingsPage.module.css";

export function PwaInstallSection() {
  const install = usePwaInstall();
  const update = usePwaUpdate();

  return (
    <section
      className={styles.card}
      aria-labelledby="install-heading"
      data-testid="pwa-install-section"
    >
      <h2 id="install-heading">Instalación</h2>

      {update.needRefresh ? (
        <div className={styles.updateBanner} data-testid="pwa-update-banner">
          <p className={styles.meta}>Nueva versión disponible</p>
          <button
            type="button"
            className={styles.button}
            data-testid="pwa-update-button"
            onClick={() => {
              void update.applyUpdate();
            }}
          >
            Actualizar
          </button>
        </div>
      ) : null}

      {install.state === "installable" ? (
        <>
          <p className={styles.meta}>Desk Dock puede instalarse como aplicación.</p>
          <button
            type="button"
            className={styles.button}
            data-testid="pwa-install-button"
            onClick={() => {
              void install.install();
            }}
          >
            Instalar Desk Dock
          </button>
        </>
      ) : null}

      {install.state === "installed" ? (
        <p className={styles.meta} data-testid="pwa-installed-status">
          ✓ Desk Dock está instalado
        </p>
      ) : null}

      {install.state === "ios-manual" ? (
        <div data-testid="pwa-ios-instructions">
          <p className={styles.meta}>Instalar Desk Dock</p>
          <ol className={styles.steps}>
            <li>Abre Compartir</li>
            <li>Pulsa &quot;Añadir a pantalla de inicio&quot;</li>
            <li>Activa &quot;Abrir como app&quot; si aparece</li>
            <li>Abre Desk Dock desde el icono</li>
          </ol>
        </div>
      ) : null}

      {install.state === "desktop-manual" || install.state === "unavailable" ? (
        <p className={styles.meta} data-testid="pwa-manual-install">
          La instalación automática no está disponible en este navegador. Puedes usar Desk Dock
          con normalidad desde el navegador, o buscar &quot;Instalar aplicación&quot; en el menú
          del navegador si aparece.
        </p>
      ) : null}

      {install.state === "unsupported" ? (
        <p className={styles.meta} data-testid="pwa-unsupported">
          Este navegador no admite instalación como aplicación. Desk Dock sigue funcionando en la
          pestaña.
        </p>
      ) : null}
    </section>
  );
}
