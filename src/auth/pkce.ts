const VERIFIER_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";

function getCrypto(): Crypto {
  if (typeof globalThis.crypto === "undefined") {
    throw new Error("Web Crypto no está disponible en este entorno.");
  }
  return globalThis.crypto;
}

/** Codifica bytes en Base64 URL-safe sin padding. */
export function base64UrlEncode(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (let i = 0; i < view.length; i += 1) {
    binary += String.fromCharCode(view[i]!);
  }
  const base64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(binary, "binary").toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function generateRandomString(
  length: number,
  alphabet = VERIFIER_ALPHABET,
): string {
  if (length < 1) {
    throw new Error("length must be >= 1");
  }
  const crypto = getCrypto();
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += alphabet[bytes[i]! % alphabet.length]!;
  }
  return result;
}

/** Genera code_verifier PKCE (43–128 caracteres URL-safe). */
export function generateCodeVerifier(length = 64): string {
  const size = Math.min(128, Math.max(43, length));
  return generateRandomString(size);
}

export function generateState(length = 32): string {
  return generateRandomString(length);
}

export async function sha256(input: string): Promise<ArrayBuffer> {
  const crypto = getCrypto();
  if (!crypto.subtle) {
    throw new Error("crypto.subtle no está disponible.");
  }
  const data = new TextEncoder().encode(input);
  return crypto.subtle.digest("SHA-256", data);
}

/** BASE64URL(SHA256(code_verifier)) */
export async function generateCodeChallenge(verifier: string): Promise<string> {
  const digest = await sha256(verifier);
  return base64UrlEncode(digest);
}

export function isUrlSafePkceString(value: string): boolean {
  return /^[A-Za-z0-9\-._~]+$/.test(value);
}
