import { describe, expect, it } from "vitest";

import {
  base64UrlEncode,
  generateCodeChallenge,
  generateCodeVerifier,
  generateState,
  isUrlSafePkceString,
} from "@/auth/pkce";

describe("pkce", () => {
  it("genera verifier válido URL-safe de longitud PKCE", () => {
    const verifier = generateCodeVerifier(64);
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(verifier.length).toBeLessThanOrEqual(128);
    expect(isUrlSafePkceString(verifier)).toBe(true);
  });

  it("genera state aleatorio no vacío", () => {
    const a = generateState();
    const b = generateState();
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toBe(b);
    expect(isUrlSafePkceString(a)).toBe(true);
  });

  it("calcula challenge conocido para verifier fijo", async () => {
    const verifier = "test_verifier_value_for_desk_dock_pkce_01";
    const challenge = await generateCodeChallenge(verifier);
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(verifier),
    );
    expect(challenge).toBe(base64UrlEncode(digest));
    expect(challenge).not.toMatch(/[+/=]/);
  });

  it("codifica Base64 URL-safe sin +, / ni =", () => {
    const bytes = new Uint8Array([0xff, 0xef, 0x00, 0x01, 0x02]);
    const encoded = base64UrlEncode(bytes);
    expect(encoded).not.toMatch(/[+/=]/);
  });
});
