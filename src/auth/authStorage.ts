import { parseScopeString } from "@/auth/auth.config";
import {
  AUTH_STORAGE_KEYS,
  PKCE_TTL_MS,
  type PkceAttempt,
  SAFE_RETURN_PATHS,
  type SpotifyTokenBundle,
} from "@/auth/auth.types";

const DB_NAME = "desk-dock-auth";
const DB_VERSION = 1;
const STORE_NAME = "sessions";
const BUNDLE_KEY = "spotify-token-bundle";

export interface AuthStorage {
  load(): Promise<SpotifyTokenBundle | null>;
  save(bundle: SpotifyTokenBundle): Promise<void>;
  clear(): Promise<void>;
}

function isIndexedDbAvailable(): boolean {
  try {
    return typeof indexedDB !== "undefined";
  } catch {
    return false;
  }
}

export function isWebCryptoAvailable(): boolean {
  try {
    return Boolean(globalThis.crypto?.subtle && globalThis.crypto.getRandomValues);
  } catch {
    return false;
  }
}

export { isIndexedDbAvailable };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"));
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
  });
}

function isValidBundle(value: unknown): value is SpotifyTokenBundle {
  if (!value || typeof value !== "object") {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.accessToken === "string" &&
    record.accessToken.length > 0 &&
    typeof record.refreshToken === "string" &&
    record.refreshToken.length > 0 &&
    record.tokenType === "Bearer" &&
    Array.isArray(record.scope) &&
    typeof record.accessTokenExpiresAt === "number" &&
    typeof record.refreshTokenIssuedAt === "number"
  );
}

/** Almacén IndexedDB con versión de esquema para migraciones futuras. */
export function createIndexedDbAuthStorage(): AuthStorage {
  return {
    async load() {
      if (!isIndexedDbAvailable()) {
        return null;
      }
      try {
        const db = await openDb();
        return await new Promise<SpotifyTokenBundle | null>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readonly");
          const store = tx.objectStore(STORE_NAME);
          const request = store.get(BUNDLE_KEY);
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const raw = request.result as
              { schemaVersion?: number; bundle?: unknown } | undefined;
            if (!raw || raw.schemaVersion !== DB_VERSION || !isValidBundle(raw.bundle)) {
              resolve(null);
              return;
            }
            resolve(raw.bundle);
          };
          tx.oncomplete = () => db.close();
        });
      } catch {
        return null;
      }
    },

    async save(bundle) {
      if (!isIndexedDbAvailable()) {
        throw new Error("IndexedDB no disponible");
      }
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        store.put({ schemaVersion: DB_VERSION, bundle }, BUNDLE_KEY);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      });
    },

    async clear() {
      if (!isIndexedDbAvailable()) {
        return;
      }
      try {
        const db = await openDb();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readwrite");
          tx.objectStore(STORE_NAME).delete(BUNDLE_KEY);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        });
      } catch {
        // Sesión corrupta / IDB rota: no bloquear la app.
      }
    },
  };
}

export function createMemoryAuthStorage(
  initial: SpotifyTokenBundle | null = null,
): AuthStorage {
  let bundle = initial;
  return {
    async load() {
      return bundle;
    },
    async save(next) {
      bundle = next;
    },
    async clear() {
      bundle = null;
    },
  };
}

export function sanitizeReturnTo(path: string | null | undefined): string {
  if (!path) {
    return "/";
  }
  if ((SAFE_RETURN_PATHS as readonly string[]).includes(path)) {
    return path;
  }
  return "/";
}

export function savePkceAttempt(
  attempt: PkceAttempt,
  storage: Storage = sessionStorage,
): void {
  storage.setItem(AUTH_STORAGE_KEYS.pkceState, attempt.state);
  storage.setItem(AUTH_STORAGE_KEYS.pkceVerifier, attempt.codeVerifier);
  storage.setItem(AUTH_STORAGE_KEYS.pkceCreatedAt, String(attempt.createdAt));
  storage.setItem(AUTH_STORAGE_KEYS.returnTo, sanitizeReturnTo(attempt.returnTo));
}

export function loadPkceAttempt(storage: Storage = sessionStorage): PkceAttempt | null {
  const state = storage.getItem(AUTH_STORAGE_KEYS.pkceState);
  const codeVerifier = storage.getItem(AUTH_STORAGE_KEYS.pkceVerifier);
  const createdAtRaw = storage.getItem(AUTH_STORAGE_KEYS.pkceCreatedAt);
  const returnTo = sanitizeReturnTo(storage.getItem(AUTH_STORAGE_KEYS.returnTo));

  if (!state || !codeVerifier || !createdAtRaw) {
    return null;
  }
  const createdAt = Number(createdAtRaw);
  if (!Number.isFinite(createdAt)) {
    return null;
  }
  return { state, codeVerifier, createdAt, returnTo };
}

export function clearPkceAttempt(storage: Storage = sessionStorage): void {
  storage.removeItem(AUTH_STORAGE_KEYS.pkceState);
  storage.removeItem(AUTH_STORAGE_KEYS.pkceVerifier);
  storage.removeItem(AUTH_STORAGE_KEYS.pkceCreatedAt);
  storage.removeItem(AUTH_STORAGE_KEYS.returnTo);
}

export function isPkceAttemptExpired(createdAt: number, now = Date.now()): boolean {
  return now - createdAt > PKCE_TTL_MS;
}

export function normalizeTokenResponse(
  json: Record<string, unknown>,
  previous?: SpotifyTokenBundle | null,
): SpotifyTokenBundle {
  const accessToken = json.access_token;
  const tokenType = json.token_type;
  const expiresIn = json.expires_in;
  const refreshToken =
    typeof json.refresh_token === "string" && json.refresh_token.length > 0
      ? json.refresh_token
      : previous?.refreshToken;

  if (typeof accessToken !== "string" || accessToken.length === 0) {
    throw new Error("Token response missing access_token");
  }
  if (tokenType !== "Bearer" && tokenType !== "bearer") {
    throw new Error("Unexpected token_type");
  }
  if (typeof expiresIn !== "number" && typeof expiresIn !== "string") {
    throw new Error("Token response missing expires_in");
  }
  if (!refreshToken) {
    throw new Error("Token response missing refresh_token");
  }

  const expiresSeconds = Number(expiresIn);
  const now = Date.now();

  return {
    accessToken,
    refreshToken,
    tokenType: "Bearer",
    scope: parseScopeString(
      typeof json.scope === "string" ? json.scope : previous?.scope.join(" "),
    ),
    accessTokenExpiresAt: now + expiresSeconds * 1000,
    refreshTokenIssuedAt: previous?.refreshTokenIssuedAt ?? now,
  };
}
