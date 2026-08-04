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

      if (url.includes("accounts.spotify.com/api/token")) {
        const count = Number(sessionStorage.getItem("desk-dock.e2e.token-posts") ?? "0");
        sessionStorage.setItem("desk-dock.e2e.token-posts", String(count + 1));
        const body = typeof init?.body === "string" ? init.body : "";
        const json = body.includes("grant_type=refresh_token")
          ? {
              access_token: "e2e-access-refreshed",
              token_type: "Bearer",
              expires_in: 3600,
              scope: "user-read-private user-read-playback-state",
            }
          : {
              access_token: "e2e-access-token",
              token_type: "Bearer",
              expires_in: 3600,
              refresh_token: "e2e-refresh-token",
              scope:
                "user-read-private user-read-playback-state user-read-currently-playing user-modify-playback-state playlist-read-private playlist-read-collaborative user-library-read",
            };
        return new Response(JSON.stringify(json), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }

      if (url.includes("api.spotify.com/v1/me/player/devices") && method === "GET") {
        return new Response(
          JSON.stringify({
            devices: [
              {
                id: "e2e-device",
                name: "Echo E2E",
                type: "Speaker",
                is_active: true,
                volume_percent: 42,
                supports_volume: true,
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      if (url.includes("api.spotify.com/v1/me/player") && method === "GET") {
        return new Response(
          JSON.stringify({
            is_playing: true,
            progress_ms: 15_000,
            shuffle_state: false,
            repeat_state: "off",
            device: {
              id: "e2e-device",
              name: "Echo E2E",
              type: "Speaker",
              is_active: true,
              volume_percent: 42,
              supports_volume: true,
            },
            item: {
              id: "e2e-track",
              type: "track",
              name: "Canción E2E",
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

async function seedPkce(page: Page, state: string, verifier: string) {
  await page.addInitScript(
    ({ state: st, verifier: ver }) => {
      sessionStorage.setItem("desk-dock.auth.pkce.state", st);
      sessionStorage.setItem("desk-dock.auth.pkce.verifier", ver);
      sessionStorage.setItem("desk-dock.auth.pkce.created-at", String(Date.now()));
      sessionStorage.setItem("desk-dock.auth.return-to", "/settings");
    },
    { state, verifier },
  );
}

async function mockSpotifyApis(page: Page) {
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "authorization, content-type, accept",
  };

  await page.route("https://accounts.spotify.com/**", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: cors });
      return;
    }
    if (!route.request().url().includes("/api/token")) {
      await route.fulfill({ status: 404, headers: cors, body: "not found" });
      return;
    }
    const body = route.request().postData() ?? "";
    const json = body.includes("grant_type=refresh_token")
      ? {
          access_token: "e2e-access-refreshed",
          token_type: "Bearer",
          expires_in: 3600,
          scope: "user-read-private user-read-playback-state",
        }
      : {
          access_token: "e2e-access-token",
          token_type: "Bearer",
          expires_in: 3600,
          refresh_token: "e2e-refresh-token",
          scope:
            "user-read-private user-read-playback-state user-read-currently-playing user-modify-playback-state playlist-read-private playlist-read-collaborative user-library-read",
        };
    await route.fulfill({
      status: 200,
      headers: { ...cors, "content-type": "application/json" },
      body: JSON.stringify(json),
    });
  });

  await page.route("https://api.spotify.com/**", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: cors });
      return;
    }
    const url = route.request().url();
    const method = route.request().method().toUpperCase();

    if (method !== "GET") {
      await route.fulfill({
        status: 405,
        headers: cors,
        body: JSON.stringify({ error: "method not allowed in sprint 2" }),
      });
      return;
    }

    if (url.includes("/me/player/devices")) {
      await route.fulfill({
        status: 200,
        headers: { ...cors, "content-type": "application/json" },
        body: JSON.stringify({
          devices: [
            {
              id: "e2e-device",
              name: "Echo E2E",
              type: "Speaker",
              is_active: true,
              is_private_session: false,
              is_restricted: false,
              volume_percent: 42,
              supports_volume: true,
            },
          ],
        }),
      });
      return;
    }

    if (url.includes("/me/player")) {
      await route.fulfill({
        status: 200,
        headers: { ...cors, "content-type": "application/json" },
        body: JSON.stringify({
          is_playing: true,
          progress_ms: 15_000,
          shuffle_state: false,
          repeat_state: "off",
          device: {
            id: "e2e-device",
            name: "Echo E2E",
            type: "Speaker",
            is_active: true,
            volume_percent: 42,
            supports_volume: true,
          },
          item: {
            id: "e2e-track",
            uri: "spotify:track:e2e",
            type: "track",
            name: "Canción E2E",
            duration_ms: 210_000,
            explicit: false,
            artists: [{ name: "Artista E2E" }],
            album: {
              name: "Álbum E2E",
              images: [
                {
                  url: "https://i.scdn.co/image/e2e-art",
                  width: 300,
                  height: 300,
                },
              ],
            },
            external_urls: { spotify: "https://open.spotify.com/track/e2e" },
          },
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      headers: { ...cors, "content-type": "application/json" },
      body: JSON.stringify({
        id: "e2e-user",
        display_name: "Usuario E2E",
        product: "premium",
        country: "ES",
        images: [{ url: "https://i.scdn.co/image/e2e" }],
        external_urls: { spotify: "https://open.spotify.com/user/e2e-user" },
      }),
    });
  });
}

test.describe("Auth OAuth (mocks)", () => {
  test.use({ viewport: { width: 800, height: 360 } });

  test("modo mock conserva la interfaz actual", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("player-dock")).toBeVisible();
    await expect(page.getByTestId("demo-badge")).toBeVisible();
    await expect(page.getByTestId("connect-gate")).toHaveCount(0);
  });

  test("modo spotify muestra Conectar con Spotify", async ({ page }) => {
    await enableSpotifyMode(page);
    await page.goto("/");
    await expect(page.getByTestId("connect-gate")).toBeVisible();
    await expect(page.getByTestId("connect-spotify")).toBeVisible();
  });

  test("botón login genera URL con PKCE y scopes", async ({ page }) => {
    await enableSpotifyMode(page);
    await page.goto("/");
    await page.getByTestId("connect-spotify").click();
    const authUrl = await page.evaluate(() =>
      sessionStorage.getItem("desk-dock.e2e.auth-url"),
    );
    expect(authUrl).toBeTruthy();
    const url = new URL(authUrl!);
    expect(url.origin).toBe("https://accounts.spotify.com");
    expect(url.pathname).toBe("/authorize");
    expect(url.searchParams.get("client_id")).toBe(E2E_CLIENT_ID);
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).toBeTruthy();
    expect(url.searchParams.get("state")).toBeTruthy();
    const scope = url.searchParams.get("scope") ?? "";
    expect(scope).toContain("user-read-private");
    expect(scope).not.toContain("user-read-email");
    expect(url.searchParams.get("redirect_uri")).toContain("127.0.0.1");
  });

  test("callback válido conecta la cuenta", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedPkce(page, "state-ok", "verifier-value-aaaaaaaaaaaaaaaaaaaa");
    await mockSpotifyApis(page);
    await page.goto("/callback?code=e2e-code&state=state-ok");
    await expect(page.getByTestId("profile-display-name")).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByTestId("profile-display-name")).toHaveText("Usuario E2E");
  });

  test("callback con state incorrecto muestra error", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedPkce(page, "state-ok", "verifier-value-aaaaaaaaaaaaaaaaaaaa");
    await page.goto("/callback?code=e2e-code&state=wrong");
    await expect(page.getByTestId("callback-page")).toBeVisible();
    await expect(page.getByText(/no se pudo conectar/i)).toBeVisible();
    await expect(page.getByTestId("callback-reconnect")).toBeVisible();
    await page.getByTestId("callback-reconnect").click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByTestId("connect-spotify")).toBeVisible();
  });

  test("callback cancelado permite volver al dock", async ({ page }) => {
    await enableSpotifyMode(page);
    await page.goto("/callback?error=access_denied");
    await expect(page.getByText(/autorización cancelada/i)).toBeVisible();
    await page.getByTestId("callback-home").click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId("connect-gate")).toBeVisible();
  });

  test("callback vacío sin sesión ofrece reconectar", async ({ page }) => {
    await enableSpotifyMode(page);
    await page.goto("/callback");
    await expect(
      page.getByText(/esta autorización ya no está disponible/i),
    ).toBeVisible();
    await page.getByTestId("callback-reconnect").click();
    await expect(page).toHaveURL(/\/settings$/);
  });

  test("callback vacío con sesión autenticada va a settings", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedPkce(page, "state-ok", "verifier-value-aaaaaaaaaaaaaaaaaaaa");
    await mockSpotifyApis(page);
    await page.goto("/callback?code=e2e-code-empty&state=state-ok");
    await expect(page.getByTestId("profile-display-name")).toHaveText("Usuario E2E", {
      timeout: 10_000,
    });
    await page.goto("/callback");
    await expect(page).toHaveURL(/\/settings$/, { timeout: 10_000 });
    await expect(page.getByTestId("profile-display-name")).toBeVisible();
  });

  test("settings muestra perfil y logout limpia sesión", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedPkce(page, "state-ok", "verifier-value-aaaaaaaaaaaaaaaaaaaa");
    await mockSpotifyApis(page);
    await page.goto("/callback?code=e2e-code-2&state=state-ok");
    await expect(page.getByTestId("profile-display-name")).toHaveText("Usuario E2E", {
      timeout: 10_000,
    });
    await page.getByTestId("logout-spotify").click();
    await page.getByTestId("confirm-logout").click();
    await expect(page.getByTestId("connect-spotify")).toBeVisible();
  });

  test("sesión se restaura al recargar", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedPkce(page, "state-ok", "verifier-value-aaaaaaaaaaaaaaaaaaaa");
    await mockSpotifyApis(page);
    await page.goto("/callback?code=e2e-code-3&state=state-ok");
    await expect(page.getByTestId("profile-display-name")).toHaveText("Usuario E2E", {
      timeout: 10_000,
    });
    await page.reload();
    await expect(page.getByTestId("profile-display-name")).toHaveText("Usuario E2E", {
      timeout: 10_000,
    });
  });

  test("token expirado se renueva", async ({ page }) => {
    await enableSpotifyMode(page);
    await mockSpotifyApis(page);

    await page.addInitScript(() => {
      const openDb = () =>
        new Promise<IDBDatabase>((resolve, reject) => {
          const req = indexedDB.open("desk-dock-auth", 1);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains("sessions")) {
              db.createObjectStore("sessions");
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });

      (window as Window & { __deskDockSeedReady?: Promise<void> }).__deskDockSeedReady =
        openDb().then(
          (db) =>
            new Promise<void>((resolve, reject) => {
              const tx = db.transaction("sessions", "readwrite");
              tx.objectStore("sessions").put(
                {
                  schemaVersion: 1,
                  bundle: {
                    accessToken: "stale-access",
                    refreshToken: "e2e-refresh-token",
                    tokenType: "Bearer",
                    scope: ["user-read-private"],
                    accessTokenExpiresAt: Date.now() - 1_000,
                    refreshTokenIssuedAt: Date.now() - 60_000,
                  },
                },
                "spotify-token-bundle",
              );
              tx.oncomplete = () => {
                db.close();
                resolve();
              };
              tx.onerror = () => reject(tx.error);
            }),
        );
    });

    await page.goto("/settings");
    await page.evaluate(
      () =>
        (window as Window & { __deskDockSeedReady?: Promise<void> }).__deskDockSeedReady,
    );
    await page.reload();
    await expect(page.getByTestId("profile-display-name")).toHaveText("Usuario E2E", {
      timeout: 10_000,
    });
  });

  test("doble render del callback no intercambia dos veces", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedPkce(page, "state-ok", "verifier-value-aaaaaaaaaaaaaaaaaaaa");
    await page.addInitScript(() => {
      sessionStorage.setItem("desk-dock.e2e.token-posts", "0");
    });

    await page.goto("/callback?code=once-code&state=state-ok");
    await expect(page.getByTestId("profile-display-name")).toHaveText("Usuario E2E", {
      timeout: 10_000,
    });
    const tokenPosts = await page.evaluate(() =>
      Number(sessionStorage.getItem("desk-dock.e2e.token-posts") ?? "0"),
    );
    expect(tokenPosts).toBe(1);
  });

  test("diagnostics no contiene tokens", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedPkce(page, "state-ok", "verifier-value-aaaaaaaaaaaaaaaaaaaa");
    await page.goto("/callback?code=e2e-code-4&state=state-ok");
    await expect(page.getByTestId("profile-display-name")).toHaveText("Usuario E2E", {
      timeout: 10_000,
    });
    await page.goto("/diagnostics");
    const text = await page.getByTestId("diagnostics-list").innerText();
    expect(text).not.toContain("e2e-access-token");
    expect(text).not.toContain("e2e-refresh-token");
    expect(text).not.toMatch(/Bearer\s+\w+/i);
    expect(text).toContain("e2e-…0001");
  });

  test("800×360 sin overflow en modo spotify conectado", async ({ page }) => {
    await enableSpotifyMode(page);
    await seedPkce(page, "state-ok", "verifier-value-aaaaaaaaaaaaaaaaaaaa");
    await page.addInitScript(() => {
      sessionStorage.setItem("desk-dock.auth.return-to", "/");
    });
    await page.goto("/callback?code=e2e-code-5&state=state-ok");
    await expect(page.getByTestId("live-playback-badge")).toBeVisible({
      timeout: 10_000,
    });
    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      return {
        horizontal: doc.scrollWidth > doc.clientWidth + 1,
        vertical: doc.scrollHeight > doc.clientHeight + 1,
      };
    });
    expect(overflow.horizontal).toBe(false);
    expect(overflow.vertical).toBe(false);
  });
});
