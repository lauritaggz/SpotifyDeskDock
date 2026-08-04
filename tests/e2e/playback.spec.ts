import { expect, type Page, test } from "@playwright/test";

const E2E_CLIENT_ID = "e2e-test-client-id-0001";

async function enableSpotifyMode(page: Page) {
  await page.addInitScript(() => {
    sessionStorage.setItem("desk-dock.e2e.data-mode", "spotify");
    window.__deskDockNavigate = (url: string) => {
      sessionStorage.setItem("desk-dock.e2e.auth-url", url);
    };

    window.__deskDockFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(
        typeof input === "string" || input instanceof URL ? input : input.url,
      );
      const method = (init?.method ?? "GET").toUpperCase();
      const scenario = sessionStorage.getItem("desk-dock.e2e.player-scenario") ?? "track";

      if (url.includes("accounts.spotify.com/api/token")) {
        return new Response(
          JSON.stringify({
            access_token: "e2e-access-token",
            token_type: "Bearer",
            expires_in: 3600,
            refresh_token: "e2e-refresh-token",
            scope:
              "user-read-private user-read-playback-state user-modify-playback-state",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      // Comandos Player (Sprint 3)
      if (
        url.includes("api.spotify.com/v1/me/player") &&
        method !== "GET" &&
        !url.includes("/devices")
      ) {
        const writes = JSON.parse(
          sessionStorage.getItem("desk-dock.e2e.player-writes") ?? "[]",
        ) as string[];
        writes.push(`${method} ${url}`);
        sessionStorage.setItem("desk-dock.e2e.player-writes", JSON.stringify(writes));
        sessionStorage.setItem("desk-dock.e2e.player-write", method);

        if (scenario === "command-403") {
          return new Response(
            JSON.stringify({
              error: { message: "Premium required", reason: "PREMIUM_REQUIRED" },
            }),
            { status: 403, headers: { "content-type": "application/json" } },
          );
        }
        if (scenario === "command-429") {
          return new Response(JSON.stringify({ error: { message: "rate" } }), {
            status: 429,
            headers: { "content-type": "application/json", "Retry-After": "60" },
          });
        }
        if (url.includes("/play") || method === "PUT" || method === "POST") {
          try {
            const path = new URL(url).pathname;
            if (path.endsWith("/me/player") && method === "PUT") {
              sessionStorage.setItem("desk-dock.e2e.transferred", "1");
            }
          } catch {
            // ignore
          }
          if (url.includes("/me/player/pause")) {
            sessionStorage.setItem("desk-dock.e2e.is-playing", "0");
          }
          if (url.includes("/me/player/play")) {
            sessionStorage.setItem("desk-dock.e2e.is-playing", "1");
          }
          if (url.includes("/me/player/seek")) {
            try {
              const pos = new URL(url).searchParams.get("position_ms");
              if (pos) {
                sessionStorage.setItem("desk-dock.e2e.progress-ms", pos);
              }
            } catch {
              // ignore
            }
          }
          return new Response(null, { status: 204 });
        }
      }

      if (url.includes("api.spotify.com/v1/me/player/devices") && method === "GET") {
        const count = Number(sessionStorage.getItem("desk-dock.e2e.devices-gets") ?? "0");
        sessionStorage.setItem("desk-dock.e2e.devices-gets", String(count + 1));
        if (scenario === "devices-empty") {
          return new Response(JSON.stringify({ devices: [] }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({
            devices: [
              {
                id: "e2e-device",
                name: "Echo E2E",
                type: "Speaker",
                is_active: sessionStorage.getItem("desk-dock.e2e.transferred") !== "1",
                volume_percent: 42,
                supports_volume: true,
              },
              {
                id: "e2e-phone",
                name: "Phone E2E",
                type: "Smartphone",
                is_active: sessionStorage.getItem("desk-dock.e2e.transferred") === "1",
                volume_percent: 30,
                supports_volume: true,
              },
              {
                id: "e2e-restricted",
                name: "Restricted Box",
                type: "Speaker",
                is_active: false,
                is_restricted: true,
                volume_percent: null,
                supports_volume: false,
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      if (url.includes("api.spotify.com/v1/me/player") && method === "GET") {
        const count = Number(sessionStorage.getItem("desk-dock.e2e.player-gets") ?? "0");
        sessionStorage.setItem("desk-dock.e2e.player-gets", String(count + 1));

        if (scenario === "204") {
          return new Response(null, { status: 204 });
        }
        if (scenario === "429") {
          return new Response(JSON.stringify({ error: { message: "rate" } }), {
            status: 429,
            headers: { "content-type": "application/json", "Retry-After": "2" },
          });
        }
        if (scenario === "episode") {
          return new Response(
            JSON.stringify({
              is_playing: true,
              progress_ms: 1000,
              item: {
                type: "episode",
                name: "Episodio E2E",
                duration_ms: 3_600_000,
                show: { name: "Podcast E2E", publisher: "Pub E2E" },
                images: [{ url: "https://i.scdn.co/image/ep", width: 300, height: 300 }],
                external_urls: { spotify: "https://open.spotify.com/episode/e2e" },
              },
              device: {
                id: "e2e-device",
                name: "Echo E2E",
                type: "Speaker",
                is_active: true,
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (scenario === "paused") {
          return new Response(
            JSON.stringify({
              is_playing: false,
              progress_ms: 40_000,
              item: {
                type: "track",
                name: "Pausada E2E",
                duration_ms: 200_000,
                artists: [{ name: "Artista" }],
                album: {
                  name: "Álbum",
                  images: [{ url: "https://i.scdn.co/image/p", width: 300, height: 300 }],
                },
              },
              device: {
                id: "e2e-device",
                name: "Echo E2E",
                type: "Speaker",
                is_active: true,
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (scenario === "long-title") {
          return new Response(
            JSON.stringify({
              is_playing: true,
              progress_ms: 1000,
              item: {
                type: "track",
                name: "Título extremadamente largo para truncar sin romper el layout del dock horizontal",
                duration_ms: 200_000,
                artists: [{ name: "Artista con nombre también bastante extendido E2E" }],
                album: { name: "Álbum", images: [] },
              },
              device: {
                id: "e2e-device",
                name: "Echo E2E",
                type: "Speaker",
                is_active: true,
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }

        return new Response(
          JSON.stringify({
            is_playing:
              sessionStorage.getItem("desk-dock.e2e.is-playing") === null
                ? true
                : sessionStorage.getItem("desk-dock.e2e.is-playing") === "1",
            progress_ms: Number(
              sessionStorage.getItem("desk-dock.e2e.progress-ms") ?? "15000",
            ),
            shuffle_state: false,
            repeat_state: "off",
            item: {
              type: "track",
              name:
                sessionStorage.getItem("desk-dock.e2e.player-scenario") === "long-title"
                  ? "Título extremadamente largo para truncar sin romper el layout del dock horizontal"
                  : "Canción E2E",
              duration_ms: 210_000,
              artists: [{ name: "Artista E2E" }],
              album: {
                name: "Álbum E2E",
                images: [
                  { url: "https://i.scdn.co/image/e2e-art", width: 300, height: 300 },
                ],
              },
              external_urls: { spotify: "https://open.spotify.com/track/e2e" },
            },
            device: {
              id:
                sessionStorage.getItem("desk-dock.e2e.transferred") === "1"
                  ? "e2e-phone"
                  : "e2e-device",
              name:
                sessionStorage.getItem("desk-dock.e2e.transferred") === "1"
                  ? "Phone E2E"
                  : "Echo E2E",
              type: "Speaker",
              is_active: true,
              volume_percent: 42,
              supports_volume: true,
            },
            actions: { disallows: {} },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      if (url.includes("api.spotify.com/v1/me") && method === "GET") {
        return new Response(
          JSON.stringify({
            id: "e2e-user",
            display_name: "Usuario E2E",
            product: "premium",
            country: "ES",
            images: [{ url: "https://i.scdn.co/image/e2e" }],
            external_urls: { spotify: "https://open.spotify.com/user/e2e-user" },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      return fetch(input, init);
    };
  });
}

async function seedSession(page: Page, scenario = "track") {
  await page.addInitScript(
    ({ scenario: sc, clientId }) => {
      sessionStorage.setItem("desk-dock.e2e.player-scenario", sc);
      sessionStorage.setItem("desk-dock.e2e.player-gets", "0");
      sessionStorage.setItem("desk-dock.e2e.devices-gets", "0");
      sessionStorage.setItem("desk-dock.e2e.player-writes", "[]");
      sessionStorage.removeItem("desk-dock.e2e.player-write");
      sessionStorage.removeItem("desk-dock.e2e.transferred");
      sessionStorage.removeItem("desk-dock.e2e.is-playing");
      sessionStorage.removeItem("desk-dock.e2e.progress-ms");
      sessionStorage.setItem("desk-dock.auth.pkce.state", "state-ok");
      sessionStorage.setItem(
        "desk-dock.auth.pkce.verifier",
        "verifier-value-aaaaaaaaaaaaaaaaaaaa",
      );
      sessionStorage.setItem("desk-dock.auth.pkce.created-at", String(Date.now()));
      sessionStorage.setItem("desk-dock.auth.return-to", "/");
      void clientId;
    },
    { scenario, clientId: E2E_CLIENT_ID },
  );
}

async function loginToDock(page: Page) {
  await page.goto("/callback?code=e2e-play&state=state-ok");
  await expect(page.getByTestId("player-dock")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("now-playing-stage")).toBeVisible({ timeout: 15_000 });
  // Badge puede truncarse en landscape bajo; la presencia en DOM basta como señal de sesión.
  await expect(page.getByTestId("live-playback-badge")).toBeAttached();
}

test.describe("Playback Sprint 2 (mocks)", () => {
  test.use({ viewport: { width: 800, height: 360 } });

  test("mock conserva demo", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("demo-badge")).toBeVisible();
    await expect(page.getByTestId("play-pause-button")).toBeEnabled();
  });

  test("Spotify muestra track", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    await expect(page.getByTestId("track-title")).toHaveText("Canción E2E");
    await expect(page.getByTestId("track-artist")).toContainText("Artista E2E");
    await expect(page.getByTestId("spotify-content-link")).toBeVisible();
  });

  test("episodio", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "episode");
    await loginToDock(page);
    await expect(page.getByTestId("track-title")).toHaveText("Episodio E2E");
    await expect(page.getByTestId("track-artist")).toContainText("Pub E2E");
  });

  test("204 Nada reproduciéndose", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "204");
    await loginToDock(page);
    await expect(page.getByTestId("no-active-playback")).toBeVisible();
  });

  test("placeholder sin artwork", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "long-title");
    await loginToDock(page);
    await expect(page.getByTestId("artwork-card")).toBeVisible();
  });

  test("título largo no rompe layout", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "long-title");
    await loginToDock(page);
    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      return doc.scrollWidth > doc.clientWidth + 1;
    });
    expect(overflow).toBe(false);
  });

  test("progreso avanza en reproducción", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    const first = await page.getByTestId("playback-progress").inputValue();
    await page.waitForTimeout(900);
    const second = await page.getByTestId("playback-progress").inputValue();
    expect(Number(second)).toBeGreaterThan(Number(first));
  });

  test("pausa detiene progreso", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "paused");
    await loginToDock(page);
    const first = await page.getByTestId("playback-progress").inputValue();
    await page.waitForTimeout(900);
    const second = await page.getByTestId("playback-progress").inputValue();
    expect(second).toBe(first);
  });

  test("devices al abrir popover", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    await page.getByTestId("device-menu-button").click();
    await expect(page.getByTestId("device-popover")).toBeVisible();
    await expect(page.getByTestId("device-e2e-device")).toBeVisible();
    await expect(page.getByTestId("transfer-disabled-hint")).toHaveCount(0);
  });

  test("restringido deshabilitado", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    await page.getByTestId("device-menu-button").click();
    await expect(page.getByTestId("device-e2e-restricted")).toBeDisabled();
  });

  test("lista vacía", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "devices-empty");
    await loginToDock(page);
    await page.getByTestId("device-menu-button").click();
    await expect(page.getByTestId("devices-empty")).toBeVisible();
  });

  test("play/pause real mockeado", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    await expect(page.getByTestId("play-pause-button")).toBeEnabled();
    await page.getByTestId("play-pause-button").click();
    await expect
      .poll(async () =>
        page.evaluate(() => sessionStorage.getItem("desk-dock.e2e.player-write")),
      )
      .toBe("PUT");
    const writes = await page.evaluate(
      () => sessionStorage.getItem("desk-dock.e2e.player-writes") ?? "",
    );
    expect(writes).toContain("/me/player/pause");
  });

  test("pending evita doble tap en play/pause", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    const btn = page.getByTestId("play-pause-button");
    await btn.click();
    await btn.click({ force: true });
    await page.waitForTimeout(400);
    const writes = await page.evaluate(() => {
      const raw = sessionStorage.getItem("desk-dock.e2e.player-writes") ?? "[]";
      return JSON.parse(raw) as string[];
    });
    const pauses = writes.filter((w) => w.includes("/me/player/pause"));
    expect(pauses.length).toBeLessThanOrEqual(1);
  });

  test("next y previous envían POST", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "paused");
    await loginToDock(page);
    await page.getByTestId("next-button").click();
    await expect
      .poll(async () =>
        page.evaluate(() => sessionStorage.getItem("desk-dock.e2e.player-writes") ?? ""),
      )
      .toContain("/me/player/next");
    // paused fixture tiene progress 40s → previous inteligente hace seek 0
    await page.evaluate(() => {
      sessionStorage.setItem("desk-dock.e2e.player-writes", "[]");
    });
    await page.getByTestId("previous-button").click();
    await expect
      .poll(async () =>
        page.evaluate(() => sessionStorage.getItem("desk-dock.e2e.player-writes") ?? ""),
      )
      .toContain("/me/player/seek");
    const writes = await page.evaluate(
      () => sessionStorage.getItem("desk-dock.e2e.player-writes") ?? "",
    );
    expect(writes).not.toContain("/me/player/previous");
  });

  test("previous con progreso bajo envía previous", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    // track fixture progress 15s → seek 0 también; forzar seek a 0 primero
    await page.getByTestId("playback-progress").fill("1000");
    await page.getByTestId("playback-progress").dispatchEvent("change");
    await expect
      .poll(async () =>
        page.evaluate(() => sessionStorage.getItem("desk-dock.e2e.player-writes") ?? ""),
      )
      .toContain("/seek");
    await page.evaluate(() => {
      sessionStorage.setItem("desk-dock.e2e.player-writes", "[]");
      sessionStorage.setItem("desk-dock.e2e.progress-ms", "1000");
    });
    // Tras seek, display debería estar cerca de 0; segundo previous → previous API
    await page.getByTestId("previous-button").click();
    await expect
      .poll(async () =>
        page.evaluate(() => sessionStorage.getItem("desk-dock.e2e.player-writes") ?? ""),
      )
      .toContain("/me/player/previous");
  });

  test("solo un botón Dispositivos", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    await expect(page.getByLabel("Dispositivos")).toHaveCount(1);
    await expect(page.getByTestId("liked-songs-shortcut")).toHaveCount(0);
    await expect(page.getByTestId("voice-search-button")).toHaveCount(0);
  });

  test("PlayerPanel estable entre títulos", async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 360 });
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    const before = await page.getByTestId("now-playing-panel").boundingBox();
    await enableSpotifyMode(page);
    await seedSession(page, "long-title");
    await loginToDock(page);
    const after = await page.getByTestId("now-playing-panel").boundingBox();
    expect(before).toBeTruthy();
    expect(after).toBeTruthy();
    expect(Math.abs((after?.width ?? 0) - (before?.width ?? 0))).toBeLessThanOrEqual(1);
    expect(Math.abs((after?.height ?? 0) - (before?.height ?? 0))).toBeLessThanOrEqual(1);
  });

  test("seek envía una sola petición al soltar", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    const slider = page.getByTestId("playback-progress");
    await slider.focus();
    await slider.fill("60000");
    await slider.dispatchEvent("change");
    await expect
      .poll(async () =>
        page.evaluate(() => sessionStorage.getItem("desk-dock.e2e.player-writes") ?? ""),
      )
      .toContain("/me/player/seek");
    const writes = await page.evaluate(() => {
      const raw = sessionStorage.getItem("desk-dock.e2e.player-writes") ?? "[]";
      return (JSON.parse(raw) as string[]).filter((w) => w.includes("/seek"));
    });
    expect(writes.length).toBe(1);
  });

  test("volumen debounce envía valor", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    const volume = page.getByTestId("volume-control").locator('input[type="range"]');
    await volume.fill("70");
    await volume.dispatchEvent("change");
    await expect
      .poll(async () =>
        page.evaluate(() => sessionStorage.getItem("desk-dock.e2e.player-writes") ?? ""),
      )
      .toContain("/me/player/volume");
  });

  test("shuffle y repeat envían PUT", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    await page.getByTestId("shuffle-button").click();
    await expect
      .poll(async () =>
        page.evaluate(() => sessionStorage.getItem("desk-dock.e2e.player-writes") ?? ""),
      )
      .toContain("/me/player/shuffle");
    await page.getByTestId("repeat-button").click();
    await expect
      .poll(async () =>
        page.evaluate(() => sessionStorage.getItem("desk-dock.e2e.player-writes") ?? ""),
      )
      .toContain("/me/player/repeat");
  });

  test("transfer exitoso", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    await page.getByTestId("device-menu-button").click();
    await page.getByTestId("device-e2e-phone").click();
    await expect
      .poll(async () =>
        page.evaluate(() => sessionStorage.getItem("desk-dock.e2e.transferred")),
      )
      .toBe("1");
  });

  test("restricted no transfiere", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    await page.getByTestId("device-menu-button").click();
    await expect(page.getByTestId("device-e2e-restricted")).toBeDisabled();
    const writes = await page.evaluate(
      () => sessionStorage.getItem("desk-dock.e2e.player-writes") ?? "[]",
    );
    expect(writes).not.toContain('/me/player"');
    expect(JSON.parse(writes) as string[]).toHaveLength(0);
  });

  test("403 muestra error sin logout", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "command-403");
    await loginToDock(page);
    await page.getByTestId("play-pause-button").click();
    await expect(page.getByTestId("command-error")).toBeVisible({ timeout: 8_000 });
    await expect(page.getByTestId("live-playback-badge")).toBeVisible();
  });

  test("429 bloquea temporalmente", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "command-429");
    await loginToDock(page);
    await page.getByTestId("play-pause-button").click();
    await expect(page.getByTestId("rate-limit-signal")).toBeVisible({ timeout: 8_000 });
    await expect(page.getByTestId("play-pause-button")).toBeDisabled();
  });

  test("controles accesibles", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    await expect(page.getByTestId("play-pause-button")).toHaveAttribute(
      "aria-pressed",
      /.*/,
    );
    await expect(page.getByTestId("shuffle-button")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(page.getByTestId("playback-progress")).toHaveAttribute(
      "aria-valuetext",
      /:/,
    );
  });

  test("no hay requests fuera del alcance", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    await page.getByTestId("play-pause-button").click();
    const writes = await page.evaluate(
      () => sessionStorage.getItem("desk-dock.e2e.player-writes") ?? "[]",
    );
    expect(writes).not.toMatch(/queue|search|library|playlists/);
  });

  test("oculta detiene polling y visible refresca", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    await page.waitForTimeout(500);
    const before = await page.evaluate(() =>
      Number(sessionStorage.getItem("desk-dock.e2e.player-gets") ?? "0"),
    );
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => "hidden",
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForTimeout(5500);
    const hidden = await page.evaluate(() =>
      Number(sessionStorage.getItem("desk-dock.e2e.player-gets") ?? "0"),
    );
    expect(hidden).toBe(before);
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => "visible",
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForTimeout(800);
    const after = await page.evaluate(() =>
      Number(sessionStorage.getItem("desk-dock.e2e.player-gets") ?? "0"),
    );
    expect(after).toBeGreaterThan(hidden);
  });

  test("640×360 sin overflow", async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 });
    await enableSpotifyMode(page);
    await seedSession(page, "track");
    await loginToDock(page);
    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      return {
        h: doc.scrollWidth > doc.clientWidth + 1,
        v: doc.scrollHeight > doc.clientHeight + 1,
      };
    });
    expect(overflow.h).toBe(false);
    expect(overflow.v).toBe(false);
  });

  test("layout organizado + screenshots Sprint 3.2", async ({ page }) => {
    const shots: Array<{ name: string; w: number; h: number }> = [
      { name: "current-desktop-1365x663", w: 1365, h: 663 },
      { name: "current-desktop-1280x720", w: 1280, h: 720 },
      { name: "current-landscape-960x432", w: 960, h: 432 },
      { name: "current-landscape-854x393", w: 854, h: 393 },
      { name: "current-landscape-800x360", w: 800, h: 360 },
      { name: "current-landscape-640x360", w: 640, h: 360 },
      { name: "current-portrait-390x844", w: 390, h: 844 },
      { name: "current-portrait-360x740", w: 360, h: 740 },
    ];

    for (const shot of shots) {
      await page.setViewportSize({ width: shot.w, height: shot.h });
      await enableSpotifyMode(page);
      await seedSession(page, "track");
      await loginToDock(page);
      await expect(page.getByTestId("ambient-artwork")).toBeVisible();
      await expect(page.getByTestId("now-playing-stage")).toBeVisible();

      const metrics = await page.evaluate(() => {
        const panel = document.querySelector(
          '[data-testid="now-playing-panel"]',
        ) as HTMLElement | null;
        const artwork = document.querySelector(
          '[data-testid="artwork-panel"]',
        ) as HTMLElement | null;
        const timeline = document.querySelector(
          '[data-testid="playback-progress"]',
        ) as HTMLElement | null;
        const controls = document.querySelector(
          '[data-testid="play-pause-button"]',
        ) as HTMLElement | null;
        if (!panel || !artwork || !timeline || !controls) {
          return null;
        }
        const pr = panel.getBoundingClientRect();
        const ar = artwork.getBoundingClientRect();
        const tr = timeline.getBoundingClientRect();
        const cr = controls.getBoundingClientRect();
        const style = getComputedStyle(panel);
        const padX =
          Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight);
        return {
          gap: Math.abs(pr.left - ar.right),
          panelBottom: pr.bottom,
          artworkBottom: ar.bottom,
          controlsBottom: cr.bottom,
          timelineWidth: tr.width,
          panelInnerWidth: pr.width - padX,
          vh: window.innerHeight,
          vw: window.innerWidth,
          overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });

      expect(metrics).toBeTruthy();
      if (!metrics) {
        continue;
      }

      if (shot.h <= 500 && shot.w >= shot.h) {
        expect(metrics.panelBottom).toBeLessThanOrEqual(metrics.vh - 4);
        expect(metrics.artworkBottom).toBeLessThanOrEqual(metrics.vh - 4);
        expect(metrics.controlsBottom).toBeLessThanOrEqual(metrics.panelBottom + 2);
        expect(metrics.timelineWidth).toBeGreaterThanOrEqual(
          metrics.panelInnerWidth * 0.6,
        );
      }
      if (shot.w >= 1100) {
        expect(metrics.timelineWidth).toBeGreaterThanOrEqual(
          metrics.panelInnerWidth * 0.65,
        );
      }
      if (shot.w <= 639) {
        expect(metrics.overflowX).toBe(false);
      }

      await page.screenshot({
        path: `artifacts/screenshots/${shot.name}.png`,
        fullPage: false,
      });
    }
  });
});
