import { Link } from "react-router-dom";

import { ROUTES } from "@/app/routes";

import styles from "./Page.module.css";

/** Compatibilidad: la ruta real vive en `app/pages/SpotifyCallbackPage`. */
export function CallbackPage() {
  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <p className={styles.eyebrow}>Auth</p>
        <h1 className={styles.title}>Callback movido</h1>
        <p className={styles.copy}>
          Usa la ruta /callback gestionada por SpotifyCallbackPage.
        </p>
        <Link to={ROUTES.home} className={styles.cta}>
          Volver al dock
        </Link>
      </section>
    </main>
  );
}
