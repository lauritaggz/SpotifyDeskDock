import { afterEach, describe, expect, it, vi } from "vitest";

import { AUTH_STORAGE_KEYS, type SpotifyTokenBundle } from "@/auth/auth.types";
import {
  clearPkceAttempt,
  createMemoryAuthStorage,
  isPkceAttemptExpired,
  loadPkceAttempt,
  normalizeTokenResponse,
  sanitizeReturnTo,
  savePkceAttempt,
} from "@/auth/authStorage";
import { TokenManager } from "@/auth/tokenManager";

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

describe("authStorage helpers", () => {
  afterEach(() => {
    clearPkceAttempt();
  });

  it("guarda y carga intento PKCE", () => {
    savePkceAttempt({
      state: "st",
      codeVerifier: "ver",
      createdAt: 1000,
      returnTo: "/settings",
    });
    expect(loadPkceAttempt()).toEqual({
      state: "st",
      codeVerifier: "ver",
      createdAt: 1000,
      returnTo: "/settings",
    });
    clearPkceAttempt();
    expect(sessionStorage.getItem(AUTH_STORAGE_KEYS.pkceState)).toBeNull();
  });

  it("sanitiza returnTo y detecta expiración", () => {
    expect(sanitizeReturnTo("/settings")).toBe("/settings");
    expect(sanitizeReturnTo("https://evil.example")).toBe("/");
    expect(isPkceAttemptExpired(Date.now() - 11 * 60 * 1000)).toBe(true);
  });

  it("memory storage guardar/cargar/limpiar", async () => {
    const storage = createMemoryAuthStorage();
    await storage.save(bundle());
    expect((await storage.load())?.accessToken).toBe("access-1");
    await storage.clear();
    expect(await storage.load()).toBeNull();
  });

  it("normaliza refresh conservando refresh token previo", () => {
    const previous = bundle({ refreshToken: "old-refresh" });
    const next = normalizeTokenResponse(
      {
        access_token: "access-2",
        token_type: "Bearer",
        expires_in: 3600,
        scope: "user-read-private",
      },
      previous,
    );
    expect(next.refreshToken).toBe("old-refresh");
    expect(next.accessToken).toBe("access-2");
  });
});

describe("TokenManager", () => {
  it("devuelve token vigente sin refresh", async () => {
    const storage = createMemoryAuthStorage(bundle());
    const fetchImpl = vi.fn();
    const manager = new TokenManager({
      clientId: "client",
      storage,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    await manager.hydrate(bundle());
    await expect(manager.getValidAccessToken()).resolves.toBe("access-1");
    expect(fetchImpl).not.toHaveBeenCalled();
    manager.dispose();
  });

  it("renueva cuando el token está próximo a expirar", async () => {
    const storage = createMemoryAuthStorage();
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: "access-2",
          token_type: "Bearer",
          expires_in: 3600,
          refresh_token: "refresh-2",
          scope: "user-read-private",
        }),
        { status: 200 },
      ),
    );
    const manager = new TokenManager({
      clientId: "client",
      storage,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: () => 1_000_000,
    });
    await manager.setBundle(
      bundle({
        accessTokenExpiresAt: 1_000_000 + 30_000,
        refreshToken: "refresh-1",
      }),
    );
    await expect(manager.getValidAccessToken()).resolves.toBe("access-2");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    manager.dispose();
  });

  it("comparte un único refresh entre solicitudes concurrentes", async () => {
    let resolveFetch!: (value: Response) => void;
    const fetchImpl = vi.fn().mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    const manager = new TokenManager({
      clientId: "client",
      storage: createMemoryAuthStorage(),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: () => 1_000_000,
    });
    await manager.setBundle(bundle({ accessTokenExpiresAt: 1_000_000 + 10_000 }));

    const p1 = manager.getValidAccessToken();
    const p2 = manager.getValidAccessToken();
    resolveFetch(
      new Response(
        JSON.stringify({
          access_token: "access-shared",
          token_type: "Bearer",
          expires_in: 3600,
          scope: "user-read-private",
        }),
        { status: 200 },
      ),
    );
    await expect(Promise.all([p1, p2])).resolves.toEqual([
      "access-shared",
      "access-shared",
    ]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    manager.dispose();
  });

  it("cierra sesión si el refresh es inválido", async () => {
    const onSessionInvalidated = vi.fn();
    const storage = createMemoryAuthStorage();
    const manager = new TokenManager({
      clientId: "client",
      storage,
      onSessionInvalidated,
      fetchImpl: vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 }),
        ) as unknown as typeof fetch,
      now: () => 1_000_000,
    });
    await manager.setBundle(bundle({ accessTokenExpiresAt: 1_000_000 + 10_000 }));
    await expect(manager.getValidAccessToken()).rejects.toMatchObject({
      code: "token_refresh_failed",
    });
    expect(onSessionInvalidated).toHaveBeenCalledWith("refresh_invalid");
    expect(await storage.load()).toBeNull();
    manager.dispose();
  });

  it("error temporal de red no deja bucle", async () => {
    const fetchImpl = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("network"))
      .mockRejectedValueOnce(new TypeError("network"));
    const manager = new TokenManager({
      clientId: "client",
      storage: createMemoryAuthStorage(),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: () => 1_000_000,
    });
    await manager.setBundle(bundle({ accessTokenExpiresAt: 1_000_000 + 10_000 }));
    await expect(manager.getValidAccessToken()).rejects.toMatchObject({
      code: "network_error",
    });
    await expect(manager.getValidAccessToken()).rejects.toMatchObject({
      code: "network_error",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(manager.getBundle()).not.toBeNull();
    manager.dispose();
  });
});
