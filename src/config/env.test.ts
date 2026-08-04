import { describe, expect, it } from "vitest";

import { assertValidRedirectUri, ConfigError, createAppConfig } from "@/config/env";

describe("auth config / env", () => {
  it("modo mock sin Client ID", () => {
    const config = createAppConfig({ dataMode: "mock" });
    expect(config.enableMocks).toBe(true);
    expect(config.spotifyClientId).toBeNull();
  });

  it("modo spotify con configuración válida", () => {
    const config = createAppConfig({
      dataMode: "spotify",
      spotifyClientId: "abc123clientid",
      spotifyRedirectUri: "http://127.0.0.1:5173/callback",
    });
    expect(config.dataMode).toBe("spotify");
  });

  it("modo spotify sin Client ID falla", () => {
    expect(() => createAppConfig({ dataMode: "spotify" })).toThrow(ConfigError);
  });

  it("redirect con localhost rechazado", () => {
    expect(() => assertValidRedirectUri("http://localhost:5173/callback")).toThrow(
      /localhost/,
    );
  });

  it("loopback 127.0.0.1 aceptado", () => {
    expect(() => assertValidRedirectUri("http://127.0.0.1:5173/callback")).not.toThrow();
  });

  it("HTTPS aceptado", () => {
    expect(() =>
      assertValidRedirectUri("https://dock.example.com/callback"),
    ).not.toThrow();
  });

  it("HTTP no loopback rechazado", () => {
    expect(() => assertValidRedirectUri("http://192.168.1.10:5173/callback")).toThrow(
      /loopback/,
    );
  });
});
