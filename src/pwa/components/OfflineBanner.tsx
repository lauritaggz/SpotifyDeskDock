import { useOnlineStatus } from "@/pwa/useOnlineStatus";

import styles from "./OfflineBanner.module.css";

/** Aviso compacto offline — no altera el layout del Dock cuando hay red. */
export function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) {
    return null;
  }

  return (
    <div className={styles.banner} role="status" data-testid="offline-banner">
      Sin conexión
    </div>
  );
}
