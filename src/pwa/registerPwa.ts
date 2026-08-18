export interface RegisterPwaOptions {
  onNeedRefresh: (update: (reloadPage?: boolean) => Promise<void>) => void;
  onOfflineReady?: () => void;
}

export interface RegisterPwaHandle {
  cleanup?: () => void;
}

/**
 * Registra el SW generado por vite-plugin-pwa con flujo de update tipo prompt.
 * En tests / entornos sin virtual module, degrada sin lanzar.
 */
export function registerPwa(options: RegisterPwaOptions): RegisterPwaHandle | null {
  if (typeof window === "undefined") {
    return null;
  }

  // Evitar registro en Vitest jsdom.
  if (import.meta.env.MODE === "test") {
    return null;
  }

  let cancelled = false;

  void import("virtual:pwa-register")
    .then(({ registerSW }) => {
      if (cancelled) {
        return;
      }
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          options.onNeedRefresh(async (reloadPage = true) => {
            await updateSW(reloadPage);
          });
        },
        onOfflineReady() {
          options.onOfflineReady?.();
        },
        onRegisteredSW(_swUrl, registration) {
          // Chequeo periódico suave de updates (no fuerza reload).
          if (registration) {
            const intervalId = window.setInterval(
              () => {
                void registration.update();
              },
              60 * 60 * 1000,
            );
            // Guarda en registration para cleanup opcional vía closure.
            (
              registration as ServiceWorkerRegistration & { __deskDockInterval?: number }
            ).__deskDockInterval = intervalId;
          }
        },
      });
    })
    .catch((error: unknown) => {
      console.warn("No se pudo registrar el Service Worker PWA:", error);
    });

  return {
    cleanup: () => {
      cancelled = true;
    },
  };
}
