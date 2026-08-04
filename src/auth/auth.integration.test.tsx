import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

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
});
afterAll(() => server.close());

function renderAuth() {
  const storage = createMemoryAuthStorage();
  const config = createAppConfig({
    dataMode: "spotify",
    spotifyClientId: "test-client",
    spotifyRedirectUri: "http://127.0.0.1:5173/callback",
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthProvider configOverride={config} storage={storage}>
      {children}
    </AuthProvider>
  );
  return renderHook(() => useAuth(), { wrapper });
}

describe("OAuth callback + MSW", () => {
  it("intercambio exitoso", async () => {
    server.use(
      http.post("https://accounts.spotify.com/api/token", async () =>
        HttpResponse.json({
          access_token: "tok-a",
          token_type: "Bearer",
          expires_in: 3600,
          refresh_token: "tok-r",
          scope: "user-read-private",
        }),
      ),
      http.get("https://api.spotify.com/v1/me", () =>
        HttpResponse.json({
          id: "u1",
          display_name: "Dock User",
          product: "premium",
          country: "ES",
          images: [],
        }),
      ),
    );

    savePkceAttempt({
      state: "good-state",
      codeVerifier: "verifier-value-aaaaaaaaaaaaaaaaaaaa",
      createdAt: Date.now(),
      returnTo: "/settings",
    });

    const { result } = renderAuth();
    await waitFor(() => expect(result.current.status).toBe("anonymous"));

    await act(async () => {
      const out = await result.current.handleCallback(
        new URLSearchParams("code=auth-code&state=good-state"),
      );
      expect(out.returnTo).toBe("/settings");
    });

    await waitFor(() => expect(result.current.status).toBe("authenticated"));
    await waitFor(() => expect(result.current.profileStatus).toBe("loaded"));
    expect(result.current.profile?.displayName).toBe("Dock User");
  });

  it("usuario cancela autorización", async () => {
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.status).toBe("anonymous"));
    await act(async () => {
      await expect(
        result.current.handleCallback(
          new URLSearchParams("error=access_denied&error_description=Nope"),
        ),
      ).rejects.toMatchObject({ code: "authorization_denied" });
    });
    expect(result.current.error?.userMessage).toMatch(/cancelada/i);
  });

  it("code ausente / state ausente / state incorrecto / verifier ausente / PKCE expirado", async () => {
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.status).toBe("anonymous"));

    await act(async () => {
      await expect(
        result.current.handleCallback(new URLSearchParams("state=x")),
      ).rejects.toMatchObject({ code: "callback_invalid" });
    });

    await act(async () => {
      await expect(
        result.current.handleCallback(new URLSearchParams("code=c")),
      ).rejects.toMatchObject({ code: "callback_invalid" });
    });

    savePkceAttempt({
      state: "expected",
      codeVerifier: "v",
      createdAt: Date.now(),
      returnTo: "/",
    });
    await act(async () => {
      await expect(
        result.current.handleCallback(new URLSearchParams("code=c&state=wrong")),
      ).rejects.toMatchObject({ code: "state_mismatch" });
    });

    await act(async () => {
      await expect(
        result.current.handleCallback(new URLSearchParams("code=c&state=whatever")),
      ).rejects.toMatchObject({ code: "pkce_missing" });
    });

    savePkceAttempt({
      state: "old",
      codeVerifier: "v",
      createdAt: Date.now() - 20 * 60 * 1000,
      returnTo: "/",
    });
    await act(async () => {
      await expect(
        result.current.handleCallback(new URLSearchParams("code=c&state=old")),
      ).rejects.toMatchObject({ code: "pkce_expired" });
    });
  });

  it("callback procesado una sola vez", async () => {
    let tokenCalls = 0;
    server.use(
      http.post("https://accounts.spotify.com/api/token", async () => {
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
      returnTo: "/",
    });
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.status).toBe("anonymous"));
    const params = new URLSearchParams("code=same-code&state=s");
    await act(async () => {
      const [a, b] = await Promise.all([
        result.current.handleCallback(params),
        result.current.handleCallback(params),
      ]);
      expect(a.returnTo).toBe("/");
      expect(b.returnTo).toBe("/");
    });
    expect(tokenCalls).toBe(1);
  });

  it("token endpoint 400", async () => {
    server.use(
      http.post("https://accounts.spotify.com/api/token", () =>
        HttpResponse.json({ error: "invalid_request" }, { status: 400 }),
      ),
    );
    savePkceAttempt({
      state: "s",
      codeVerifier: "verifier-value-aaaaaaaaaaaaaaaaaaaa",
      createdAt: Date.now(),
      returnTo: "/",
    });
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.status).toBe("anonymous"));
    await act(async () => {
      await expect(
        result.current.handleCallback(new URLSearchParams("code=c&state=s")),
      ).rejects.toMatchObject({ code: "token_exchange_failed" });
    });
  });
});

describe("SpotifyApiClient MSW", () => {
  it("/me exitoso y 401 con refresh+retry", async () => {
    let accessToken = "expired";
    const getAccessToken = vi.fn(async () => accessToken);
    const onUnauthorized = vi.fn(async () => {
      accessToken = "fresh";
    });

    server.use(
      http.get("https://api.spotify.com/v1/me", ({ request }) => {
        const auth = request.headers.get("authorization");
        if (auth === "Bearer expired") {
          return HttpResponse.json({ error: "unauthorized" }, { status: 401 });
        }
        return HttpResponse.json({ id: "u1", display_name: "Ok" });
      }),
    );

    const client = new SpotifyApiClient({ getAccessToken, onUnauthorized });
    await expect(client.getCurrentUserProfile()).resolves.toMatchObject({
      displayName: "Ok",
    });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it("/me 403 429 500 y red", async () => {
    server.use(
      http.get("https://api.spotify.com/v1/me", () =>
        HttpResponse.json({ error: { message: "forbidden" } }, { status: 403 }),
      ),
    );
    const client = new SpotifyApiClient({ getAccessToken: async () => "t" });
    await expect(client.getCurrentUserProfile()).rejects.toMatchObject({
      code: "forbidden",
    });

    server.use(
      http.get("https://api.spotify.com/v1/me", () =>
        HttpResponse.json(
          { error: { message: "rate limit exceeded quota" } },
          { status: 429 },
        ),
      ),
    );
    await expect(client.getCurrentUserProfile()).rejects.toMatchObject({
      code: "rate_limited",
    });

    server.use(
      http.get("https://api.spotify.com/v1/me", () =>
        HttpResponse.json({ error: "fail" }, { status: 500 }),
      ),
    );
    await expect(client.getCurrentUserProfile()).rejects.toMatchObject({
      code: "server_error",
    });

    const offline = new SpotifyApiClient({
      getAccessToken: async () => "x",
      fetchImpl: async () => {
        throw new TypeError("Failed to fetch");
      },
    });
    await expect(offline.getCurrentUserProfile()).rejects.toMatchObject({
      code: "network_error",
    });
  });

  it("refresh exitoso e inválido vía token endpoint", async () => {
    server.use(
      http.post("https://accounts.spotify.com/api/token", async ({ request }) => {
        const body = await request.text();
        if (body.includes("bad-refresh")) {
          return HttpResponse.json({ error: "invalid_grant" }, { status: 400 });
        }
        return HttpResponse.json({
          access_token: "new-a",
          token_type: "Bearer",
          expires_in: 3600,
          scope: "user-read-private",
        });
      }),
    );

    const { refreshAccessToken } = await import("@/auth/spotifyAuthClient");
    const ok = await refreshAccessToken({
      clientId: "c",
      refreshToken: "good",
      previous: {
        accessToken: "old",
        refreshToken: "good",
        tokenType: "Bearer",
        scope: ["user-read-private"],
        accessTokenExpiresAt: Date.now(),
        refreshTokenIssuedAt: Date.now(),
      },
    });
    expect(ok.accessToken).toBe("new-a");
    expect(ok.refreshToken).toBe("good");

    await expect(
      refreshAccessToken({ clientId: "c", refreshToken: "bad-refresh" }),
    ).rejects.toMatchObject({ code: "token_refresh_failed" });
  });
});

describe("sanidad logs", () => {
  it("no imprime tokens en consola durante intercambio", async () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    server.use(
      http.post("https://accounts.spotify.com/api/token", () =>
        HttpResponse.json({
          access_token: "SECRET_ACCESS",
          token_type: "Bearer",
          expires_in: 3600,
          refresh_token: "SECRET_REFRESH",
          scope: "user-read-private",
        }),
      ),
      http.get("https://api.spotify.com/v1/me", () =>
        HttpResponse.json({ id: "u1", display_name: "Quiet" }),
      ),
    );
    savePkceAttempt({
      state: "s",
      codeVerifier: "verifier-value-aaaaaaaaaaaaaaaaaaaa",
      createdAt: Date.now(),
      returnTo: "/",
    });
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.status).toBe("anonymous"));
    await act(async () => {
      await result.current.handleCallback(new URLSearchParams("code=c&state=s"));
    });
    const dumped = [...spy.mock.calls, ...errorSpy.mock.calls]
      .flat()
      .map(String)
      .join(" ");
    expect(dumped).not.toContain("SECRET_ACCESS");
    expect(dumped).not.toContain("SECRET_REFRESH");
    spy.mockRestore();
    errorSpy.mockRestore();
  });
});
