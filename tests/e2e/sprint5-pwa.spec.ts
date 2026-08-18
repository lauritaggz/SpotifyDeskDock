import { expect, test } from "@playwright/test";

test.describe("Sprint 5 — PWA Settings", () => {
  test.use({ viewport: { width: 800, height: 360 } });

  test("Settings muestra secciones de Instalación y Modo Dock", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByTestId("settings-page")).toBeVisible();
    await expect(page.getByTestId("pwa-install-section")).toBeVisible();
    await expect(page.getByTestId("dock-mode-section")).toBeVisible();
    await expect(page.getByTestId("dock-mode-activate")).toBeVisible();
  });

  test("Modo Dock degrada sin romper cuando las APIs fallan", async ({ page }) => {
    await page.addInitScript(() => {
      const blockFs = {
        configurable: true,
        get: () => false,
      };
      Object.defineProperty(Document.prototype, "fullscreenEnabled", blockFs);
      Object.defineProperty(Document.prototype, "webkitFullscreenEnabled", blockFs);
      Object.defineProperty(document, "fullscreenEnabled", blockFs);
      Object.defineProperty(document, "webkitFullscreenEnabled", blockFs);
      HTMLElement.prototype.requestFullscreen = async () => {
        throw new Error("Fullscreen unavailable in test");
      };
      Object.defineProperty(navigator, "wakeLock", {
        configurable: true,
        value: undefined,
      });
      Object.defineProperty(screen, "orientation", {
        configurable: true,
        value: undefined,
      });
    });

    await page.goto("/settings");
    await page.getByTestId("dock-mode-activate").click();
    await expect(page.getByTestId("dock-mode-section")).toBeVisible();
    // Degradación válida: no disponible o inactivo (sin romper el flujo).
    await expect(page.getByTestId("dock-fullscreen-status")).toHaveText(
      /No disponible|Inactivo/,
    );
    await expect(page.getByTestId("dock-wake-status")).toHaveText(/no compatible|Inactivo/);
    await expect(page.getByTestId("dock-orientation-status")).toContainText("no compatible");
    await expect(page.getByTestId("dock-mode-deactivate")).toBeVisible();
  });

  test("no regresa el player al visitar Settings", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("player-dock")).toBeVisible();
    await page.goto("/settings");
    await expect(page.getByTestId("settings-page")).toBeVisible();
    await page.getByTestId("settings-back").click();
    await expect(page.getByTestId("player-dock")).toBeVisible();
    await expect(page.getByTestId("play-pause-button")).toBeVisible();
  });

  test("simula modo instalado vía display-mode standalone", async ({ page }) => {
    await page.emulateMedia({ media: "screen" });
    await page.addInitScript(() => {
      const original = window.matchMedia.bind(window);
      window.matchMedia = ((query: string) => {
        if (query.includes("display-mode: standalone")) {
          return {
            matches: true,
            media: query,
            onchange: null,
            addListener: () => undefined,
            removeListener: () => undefined,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
            dispatchEvent: () => false,
          } as MediaQueryList;
        }
        return original(query);
      }) as typeof window.matchMedia;
    });

    await page.goto("/settings");
    await expect(page.getByTestId("pwa-installed-status")).toBeVisible();
  });
});
