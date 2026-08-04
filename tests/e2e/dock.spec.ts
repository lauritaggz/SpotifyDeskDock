import { expect, test } from "@playwright/test";

test.describe("Desk Dock — diseño final", () => {
  test.use({ viewport: { width: 800, height: 360 } });

  test("carga sin scroll global y paneles visibles", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("player-dock")).toBeVisible();
    await expect(page.getByTestId("dock-background")).toBeVisible();
    await expect(page.getByTestId("artwork-card")).toBeVisible();
    await expect(page.getByTestId("now-playing-panel")).toBeVisible();
    await expect(page.getByTestId("track-title")).toBeVisible();

    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      return {
        horizontal: doc.scrollWidth > doc.clientWidth + 1,
        vertical: doc.scrollHeight > doc.clientHeight + 1,
        usesReferenceCapture: Boolean(
          document.querySelector('img[src*="Spotify-Dock-Daft-Punk"]'),
        ),
      };
    });
    expect(overflow.horizontal).toBe(false);
    expect(overflow.vertical).toBe(false);
    expect(overflow.usesReferenceCapture).toBe(false);
  });

  test("abre menú y selecciona Echo Dormitorio", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByLabel("Dispositivos")).toHaveCount(1);
    await page.getByTestId("device-menu-button").click();
    await expect(page.getByTestId("device-popover")).toBeVisible();
    await page.getByTestId("device-device-echo").click();
    await expect(page.getByTestId("active-device-name")).toContainText("Echo Dormitorio");
    await expect(page.getByTestId("device-popover")).toHaveCount(0);
  });

  test("Me gusta, carrusel y playlist", async ({ page }) => {
    await page.setViewportSize({ width: 960, height: 540 });
    await page.goto("/");
    await page.getByTestId("liked-songs-shortcut").click();
    await expect(page.getByTestId("track-title")).toHaveText("Tus canciones");

    const carousel = page.getByTestId("playlist-carousel");
    await carousel.evaluate((node) => {
      node.scrollLeft = 120;
    });
    await expect
      .poll(async () => carousel.evaluate((node) => node.scrollLeft))
      .toBeGreaterThan(0);

    await page.getByTestId("playlist-pl-gym").click();
    await expect(page.getByTestId("track-title")).toHaveText("Momentum");
  });

  test("voz y configuración", async ({ page }) => {
    await page.goto("/");
    const voiceButton = page.getByTestId("voice-search-button");
    await voiceButton.click();
    await expect(page.getByTestId("voice-dialog")).toBeVisible();
    await page.getByTestId("voice-cancel").click();
    await expect(page.getByTestId("voice-dialog")).toHaveCount(0);
    await expect(voiceButton).toBeFocused();

    await page.getByTestId("settings-link").click();
    await expect(page.getByTestId("settings-page")).toBeVisible();
    await page.getByTestId("settings-back").click();
    await expect(page.getByTestId("player-dock")).toBeVisible();
  });

  test("solo el carrusel tiene overflow horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 960, height: 540 });
    await page.goto("/");
    await expect(page.getByTestId("playlist-pl-rock")).toBeVisible();

    const result = await page.evaluate(() => {
      const carousel = document.querySelector(
        '[data-testid="playlist-carousel"]',
      ) as HTMLElement | null;
      const dock = document.querySelector(
        '[data-testid="player-dock"]',
      ) as HTMLElement | null;
      if (carousel) {
        carousel.scrollLeft = 80;
      }
      return {
        cardCount: carousel?.querySelectorAll("button").length ?? 0,
        carouselOverflow: carousel
          ? carousel.scrollWidth > carousel.clientWidth + 1
          : false,
        carouselCanScroll: carousel ? carousel.scrollLeft > 0 : false,
        dockOverflowX: dock ? dock.scrollWidth > dock.clientWidth + 1 : true,
        docOverflowX:
          document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      };
    });

    expect(result.cardCount).toBeGreaterThanOrEqual(5);
    expect(result.carouselOverflow || result.carouselCanScroll).toBe(true);
    expect(result.dockOverflowX).toBe(false);
    expect(result.docOverflowX).toBe(false);
  });

  test("landscape corto oculta carrusel demo", async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 360 });
    await page.goto("/");
    await expect(page.getByTestId("playlist-carousel")).toHaveCount(0);
  });

  test("cambia play por pausa", async ({ page }) => {
    await page.goto("/");
    const playPause = page.getByTestId("play-pause-button");
    await expect(playPause).toHaveAttribute("aria-label", "Pausar");
    await playPause.click();
    await expect(playPause).toHaveAttribute("aria-label", "Reproducir");
  });
});

for (const size of [
  { width: 640, height: 360 },
  { width: 854, height: 393 },
  { width: 960, height: 432 },
  { width: 1280, height: 720 },
]) {
  test(`responsive ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/");
    await expect(page.getByTestId("player-dock")).toBeVisible();
    await expect(page.getByTestId("now-playing-panel")).toBeVisible();
    const overflow = await page.evaluate(() => ({
      x: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      y:
        document.documentElement.scrollHeight > document.documentElement.clientHeight + 1,
    }));
    expect(overflow.x).toBe(false);
    expect(overflow.y).toBe(false);

    await page.goto("/settings");
    await expect(page.getByTestId("settings-page")).toBeVisible();
  });
}

test.describe("Orientación vertical", () => {
  test("layout vertical funcional", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByTestId("player-dock")).toBeVisible();
    await expect(page.getByTestId("now-playing-stage")).toBeVisible();
    await expect(page.getByTestId("orientation-gate")).toHaveCount(0);
  });
});
