import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { SpotifyTokenBundle } from "@/auth/auth.types";
import { AuthProvider, resetAuthCallbackCache, useAuth } from "@/auth/AuthProvider";
import {
  clearPkceAttempt,
  createMemoryAuthStorage,
  savePkceAttempt,
} from "@/auth/authStorage";
import { createAppConfig } from "@/config/env";
import { SpotifyApiClient } from "@/spotify/spotifyApiClient";
import { act, renderHook, waitFor } from "@/test/test-utils";

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  clearPkceAttempt();
  resetAuthCallbackCache();
  vi.unstubAllGlobals();
});
afterAll(() => server.close());

function bundle(overrides: Partial<SpotifyTokenBundle> = {}): SpotifyTokenBundle {
  return {
    accessToken: "access-1",
    refreshToken: "refresh-1",
    tokenType: "Bearer",
    scope: ["user-read-private"],
    accessTokenExpiresAt: Date.now() + 3_600_000,
    refreshTokenIssuedAt: Date.now(),
    ...overrides,
  };
}

function renderAuth(storage = createMemoryAuthStorage(), fetchImpl?: typeof fetch) {
  const config = createAppConfig({
    dataMode: "spotify",
    spotifyClientId: "test-client",
    spotifyRedirectUri: "http://127.0.0.1:5173/callback",
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthProvider
      configOverride={config}
      storage={storage}
      {...(fetchImpl ? { fetchImpl } : {})}
    >
      {children}
    </AuthProvider>
  );
  return renderHook(() => useAuth(), { wrapper });
}

describe("carga de perfil tras sesión", () => {
  it("restaurar IndexedDB dispara GET /v1/me", async () => {
    let meCalls = 0;
    server.use(
      http.get("https://api.spotify.com/v1/me", () => {
        meCalls += 1;
        return HttpResponse.json({ id: "u1", display_name: "Restored" });
      }),
    );

    const storage = createMemoryAuthStorage(bundle());
    const { result } = renderAuth(storage);

    await waitFor(() => expect(result.current.status).toBe("authenticated"));
    await waitFor(() => expect(result.current.profileStatus).toBe("loaded"));
    expect(result.current.profile?.displayName).toBe("Restored");
    expect(meCalls).toBe(1);
    expect(result.current.getDiagnostics().profileLoaded).toBe(true);
  });

  it("callback exitoso dispara GET /v1/me", async () => {
    let meCalls = 0;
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
      http.get("https://api.spotify.com/v1/me", () => {
        meCalls += 1;
        return HttpResponse.json({ id: "u1", display_name: "From Callback" });
      }),
    );

    savePkceAttempt({
      state: "s",
      codeVerifier: "verifier-value-aaaaaaaaaaaaaaaaaaaa",
      createdAt: Date.now(),
      returnTo: "/settings",
    });

    const { result } = renderAuth();
    await waitFor(() => expect(result.current.status).toBe("anonymous"));

    await act(async () => {
      await result.current.handleCallback(new URLSearchParams("code=c&state=s"));
    });

    await waitFor(() => expect(result.current.profileStatus).toBe("loaded"));
    expect(result.current.profile?.displayName).toBe("From Callback");
    expect(meCalls).toBeGreaterThanOrEqual(1);
  });

  it("solo se llama una vez con cargas concurrentes (Strict Mode)", async () => {
    let meCalls = 0;
    server.use(
      http.get("https://api.spotify.com/v1/me", async () => {
        meCalls += 1;
        await new Promise((r) => setTimeout(r, 30));
        return HttpResponse.json({ id: "u1", display_name: "Once" });
      }),
    );

    const storage = createMemoryAuthStorage(bundle());
    const { result } = renderAuth(storage);
    await waitFor(() => expect(result.current.status).toBe("authenticated"));

    await act(async () => {
      await Promise.all([
        result.current.loadProfile(),
        result.current.loadProfile(),
        result.current.loadProfile(),
      ]);
    });

    await waitFor(() => expect(result.current.profileStatus).toBe("loaded"));
    // 1 de restauración + como máximo 1 compartida por in-flight (no 3 extra)
    expect(meCalls).toBeLessThanOrEqual(2);
  });

  it("profile idle pasa a loading y loaded", async () => {
    const statuses: string[] = [];
    server.use(
      http.get("https://api.spotify.com/v1/me", async () => {
        await new Promise((r) => setTimeout(r, 20));
        return HttpResponse.json({ id: "u1", display_name: "Flow" });
      }),
    );

    const storage = createMemoryAuthStorage(bundle());
    const { result } = renderAuth(storage);

    await waitFor(() => {
      statuses.push(result.current.profileStatus);
      expect(["idle", "loading", "loaded"]).toContain(result.current.profileStatus);
      expect(result.current.profileStatus).toBe("loaded");
    });
    expect(statuses.some((s) => s === "loading" || s === "idle")).toBe(true);
  });

  it("placeholder visual no impide la petición (perfil null hasta loaded)", async () => {
    server.use(
      http.get("https://api.spotify.com/v1/me", () =>
        HttpResponse.json({ id: "u1", display_name: null }),
      ),
    );
    const { result } = renderAuth(createMemoryAuthStorage(bundle()));
    await waitFor(() => expect(result.current.profileStatus).toBe("loaded"));
    expect(result.current.profile).not.toBeNull();
    expect(result.current.profile?.displayName).toBeNull();
    expect(result.current.getDiagnostics().profileLoaded).toBe(true);
  });

  it("error temporal permite reintentar", async () => {
    let meCalls = 0;
    server.use(
      http.get("https://api.spotify.com/v1/me", () => {
        meCalls += 1;
        if (meCalls === 1) {
          return HttpResponse.json({ error: "fail" }, { status: 500 });
        }
        return HttpResponse.json({ id: "u1", display_name: "Retry Ok" });
      }),
    );

    const { result } = renderAuth(createMemoryAuthStorage(bundle()));
    await waitFor(() => expect(result.current.profileStatus).toBe("error"));
    expect(result.current.status).toBe("authenticated");

    await act(async () => {
      await result.current.loadProfile();
    });
    await waitFor(() => expect(result.current.profileStatus).toBe("loaded"));
    expect(result.current.profile?.displayName).toBe("Retry Ok");
  });

  it("401 hace refresh y un solo retry", async () => {
    let meCalls = 0;
    let refreshCalls = 0;
    server.use(
      http.post("https://accounts.spotify.com/api/token", () => {
        refreshCalls += 1;
        return HttpResponse.json({
          access_token: "fresh",
          token_type: "Bearer",
          expires_in: 3600,
          scope: "user-read-private",
        });
      }),
      http.get("https://api.spotify.com/v1/me", ({ request }) => {
        meCalls += 1;
        const auth = request.headers.get("authorization");
        if (auth === "Bearer access-1") {
          return HttpResponse.json({ error: "unauthorized" }, { status: 401 });
        }
        return HttpResponse.json({ id: "u1", display_name: "After Refresh" });
      }),
    );

    // Token ya próximo a no necesitar refresh por expiración; el 401 fuerza refresh vía onUnauthorized.
    const { result } = renderAuth(
      createMemoryAuthStorage(
        bundle({ accessToken: "access-1", accessTokenExpiresAt: Date.now() + 3_600_000 }),
      ),
    );
    await waitFor(() => expect(result.current.profileStatus).toBe("loaded"));
    expect(result.current.profile?.displayName).toBe("After Refresh");
    expect(meCalls).toBe(2);
    expect(refreshCalls).toBe(1);
  });

  it("403 conserva authenticated", async () => {
    server.use(
      http.get("https://api.spotify.com/v1/me", () =>
        HttpResponse.json({ error: { message: "forbidden" } }, { status: 403 }),
      ),
    );
    const { result } = renderAuth(createMemoryAuthStorage(bundle()));
    await waitFor(() => expect(result.current.profileStatus).toBe("error"));
    expect(result.current.status).toBe("authenticated");
    expect(result.current.profileError?.code).toBe("spotify_forbidden");
  });

  it("globalThis.fetch se usa en modo real", async () => {
    const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/v1/me")) {
        return new Response(JSON.stringify({ id: "u1", display_name: "Spy" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchSpy);

    const client = new SpotifyApiClient({
      getAccessToken: async () => "tok",
    });
    await expect(client.getCurrentUserProfile()).resolves.toMatchObject({
      displayName: "Spy",
    });
    expect(fetchSpy).toHaveBeenCalled();
    const call = fetchSpy.mock.calls[0] as unknown as [RequestInfo | URL, RequestInit?];
    expect(String(call[0])).toBe("https://api.spotify.com/v1/me");
    expect(call[1]?.method).toBe("GET");
    expect(call[1]?.headers).toMatchObject({
      Authorization: "Bearer tok",
      Accept: "application/json",
    });
  });

  it("hook E2E no interfiere cuando VITE_ENABLE_E2E_OVERRIDES no está activo", async () => {
    const hooked = vi.fn();
    (window as Window & { __deskDockFetch?: typeof fetch }).__deskDockFetch =
      hooked as unknown as typeof fetch;

    server.use(
      http.get("https://api.spotify.com/v1/me", () =>
        HttpResponse.json({ id: "u1", display_name: "No Hook" }),
      ),
    );

    const { result } = renderAuth(createMemoryAuthStorage(bundle()));
    await waitFor(() => expect(result.current.profileStatus).toBe("loaded"));
    expect(hooked).not.toHaveBeenCalled();
    expect(result.current.profile?.displayName).toBe("No Hook");

    delete (window as Window & { __deskDockFetch?: typeof fetch }).__deskDockFetch;
  });
});
