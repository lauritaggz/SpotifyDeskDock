export async function registerServiceWorker(): Promise<void> {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  try {
    const registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
    });
    await registration.update?.();
  } catch (error) {
    console.warn("No se pudo registrar el Service Worker:", error);
  }
}
