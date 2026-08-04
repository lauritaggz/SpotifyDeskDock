import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import {
  createMemoryRouter,
  MemoryRouter,
  Route,
  RouterProvider,
  Routes,
  useLocation,
} from "react-router-dom";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import {
  resetCallbackSearchCapture,
  SpotifyCallbackPage,
} from "@/app/pages/SpotifyCallbackPage";
import { ROUTES } from "@/app/routes";
import { AUTH_STORAGE_KEYS, type SpotifyTokenBundle } from "@/auth/auth.types";
import { AuthProvider, resetAuthCallbackCache } from "@/auth/AuthProvider";
import {
  clearPkceAttempt,
  createMemoryAuthStorage,
  savePkceAttempt,
} from "@/auth/authStorage";
import { createAppConfig } from "@/config/env";
import { act, render, screen, waitFor } from "@/test/test-utils";

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  clearPkceAttempt();
  resetAuthCallbackCache();
  resetCallbackSearchCapture();
  window.history.replaceState({}, "", "/");
  vi.restoreAllMocks();
});
afterAll(() => server.close());

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location-path">{location.pathname}</div>;
}

function bundle(): SpotifyTokenBundle {
  return {
    accessToken: "access-1",
    refreshToken: "refresh-1",
    tokenType: "Bearer",
    scope: ["user-read-private"],
    accessTokenExpiresAt: Date.now() + 3_600_000,
    refreshTokenIssuedAt: Date.now(),
  };
}

function renderCallback(
  initialEntry: string,
  options?: {
    storageBundle?: SpotifyTokenBundle | null;
  },
): ReturnType<typeof render> {
  window.history.replaceState({}, "", initialEntry);
  const storage = createMemoryAuthStorage(options?.storageBundle ?? null);
  const config = createAppConfig({
    dataMode: "spotify",
    spotifyClientId: "test-client",
    spotifyRedirectUri: "http://127.0.0.1:5173/callback",
  });

  return render(
    <AuthProvider configOverride={config} storage={storage}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route
            path={ROUTES.callback}
            element={
              <>
                <SpotifyCallbackPage />
                <LocationProbe />
              </>
            }
          />
          <Route
            path={ROUTES.settings}
            element={
              <>
                <div data-testid="settings-marker">settings</div>
                <LocationProbe />
              </>
            }
          />
          <Route
            path={ROUTES.home}
            element={
              <>
                <div data-testid="home-marker">home</div>
                <LocationProbe />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe("SpotifyCallbackPage", () => {
  it("/callback vacío con sesión autenticada → /settings", async () => {
    server.use(
      http.get("https://api.spotify.com/v1/me", () =>
        HttpResponse.json({ id: "u1", display_name: "Ok" }),
      ),
    );
    renderCallback("/callback", { storageBundle: bundle() });
    await waitFor(() =>
      expect(screen.getByTestId("location-path")).toHaveTextContent("/settings"),
    );
  });

  it("/callback vacío sin sesión → acción para reconectar", async () => {
    renderCallback("/callback");
    await waitFor(() =>
      expect(
        screen.getByText(/esta autorización ya no está disponible/i),
      ).toBeInTheDocument(),
    );
    expect(screen.getByTestId("callback-reconnect")).toBeInTheDocument();
  });

  it("botón reconectar limpia PKCE y navega a /settings con replace", async () => {
    savePkceAttempt({
      state: "old",
      codeVerifier: "old-verifier-aaaaaaaaaaaaaaaaaaaa",
      createdAt: Date.now(),
      returnTo: "/",
    });
    renderCallback("/callback");
    await waitFor(() => screen.getByTestId("callback-reconnect"));
    await act(async () => {
      screen.getByTestId("callback-reconnect").click();
    });
    await waitFor(() =>
      expect(screen.getByTestId("location-path")).toHaveTextContent("/settings"),
    );
    expect(sessionStorage.getItem(AUTH_STORAGE_KEYS.pkceState)).toBeNull();
    expect(sessionStorage.getItem(AUTH_STORAGE_KEYS.pkceVerifier)).toBeNull();
  });

  it("callback consumido no se procesa otra vez", async () => {
    let tokenCalls = 0;
    server.use(
      http.post("https://accounts.spotify.com/api/token", () => {
        tokenCalls += 1;
        return HttpResponse.json({
          access_token: "tok-a",
          token_type: "Bearer",
          expires_in: 3600,
          refresh_token: "tok-r",
          scope: "user-read-private",
        });
      }),
      http.get("https://api.spotify.com/v1/me", () =>
        HttpResponse.json({ id: "u1", display_name: "Once" }),
      ),
    );
    savePkceAttempt({
      state: "s",
      codeVerifier: "verifier-value-aaaaaaaaaaaaaaaaaaaa",
      createdAt: Date.now(),
      returnTo: "/settings",
    });

    renderCallback("/callback?code=once&state=s");
    await waitFor(() =>
      expect(screen.getByTestId("location-path")).toHaveTextContent("/settings"),
    );
    expect(tokenCalls).toBe(1);

    resetCallbackSearchCapture();
    window.history.replaceState({}, "", "/callback");
    renderCallback("/callback");
    await waitFor(() =>
      expect(
        screen.getByText(/esta autorización ya no está disponible/i),
      ).toBeInTheDocument(),
    );
    expect(tokenCalls).toBe(1);
  });

  it("botón reintentar no reutiliza el código (va a settings)", async () => {
    savePkceAttempt({
      state: "expected",
      codeVerifier: "verifier-value-aaaaaaaaaaaaaaaaaaaa",
      createdAt: Date.now(),
      returnTo: "/",
    });
    renderCallback("/callback?code=c&state=wrong");
    await waitFor(() => screen.getByTestId("callback-reconnect"));
    expect(screen.queryByTestId("callback-retry")).toBeNull();
    expect(screen.getByText(/no se pudo conectar/i)).toBeInTheDocument();
    await act(async () => {
      screen.getByTestId("callback-reconnect").click();
    });
    await waitFor(() =>
      expect(screen.getByTestId("location-path")).toHaveTextContent("/settings"),
    );
    expect(window.location.search).not.toContain("code=");
  });

  it("error de perfil conserva autenticación y va a /settings", async () => {
    server.use(
      http.post("https://accounts.spotify.com/api/token", () =>
        HttpResponse.json({
          access_token: "tok-a",
          token_type: "Bearer",
          expires_in: 3600,
          refresh_token: "tok-r",
          scope: "user-read-private",
        }),
      ),
      http.get("https://api.spotify.com/v1/me", () =>
        HttpResponse.json({ error: "fail" }, { status: 500 }),
      ),
    );
    savePkceAttempt({
      state: "s",
      codeVerifier: "verifier-value-aaaaaaaaaaaaaaaaaaaa",
      createdAt: Date.now(),
      returnTo: "/",
    });

    renderCallback("/callback?code=c&state=s");
    await waitFor(() =>
      expect(screen.getByTestId("location-path")).toHaveTextContent("/settings"),
    );
    expect(screen.queryByText(/no se pudo conectar/i)).toBeNull();
  });

  it("volver al dock navega a / con replace", async () => {
    renderCallback("/callback");
    await waitFor(() => screen.getByTestId("callback-home"));
    await act(async () => {
      screen.getByTestId("callback-home").click();
    });
    await waitFor(() =>
      expect(screen.getByTestId("location-path")).toHaveTextContent("/"),
    );
    expect(screen.getByTestId("home-marker")).toBeInTheDocument();
  });

  it("navegación usa replace", async () => {
    window.history.replaceState({}, "", "/callback");
    const storage = createMemoryAuthStorage(null);
    const config = createAppConfig({
      dataMode: "spotify",
      spotifyClientId: "test-client",
      spotifyRedirectUri: "http://127.0.0.1:5173/callback",
    });

    const router = createMemoryRouter(
      [
        {
          path: ROUTES.callback,
          element: (
            <>
              <SpotifyCallbackPage />
              <LocationProbe />
            </>
          ),
        },
        {
          path: ROUTES.settings,
          element: (
            <>
              <div data-testid="settings-marker">settings</div>
              <LocationProbe />
            </>
          ),
        },
        {
          path: ROUTES.home,
          element: (
            <>
              <div data-testid="home-marker">home</div>
              <LocationProbe />
            </>
          ),
        },
      ],
      { initialEntries: ["/callback"] },
    );

    render(
      <AuthProvider configOverride={config} storage={storage}>
        <RouterProvider router={router} />
      </AuthProvider>,
    );

    await waitFor(() => screen.getByTestId("callback-reconnect"));
    await act(async () => {
      screen.getByTestId("callback-reconnect").click();
    });
    await waitFor(() =>
      expect(screen.getByTestId("location-path")).toHaveTextContent("/settings"),
    );
    expect(router.state.historyAction).toBe("REPLACE");
  });
});
