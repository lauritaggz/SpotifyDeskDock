import { beforeAll, describe, expect, it } from "vitest";

import type { SpotifyTokenBundle } from "@/auth/auth.types";
import { createIndexedDbAuthStorage, isIndexedDbAvailable } from "@/auth/authStorage";

type StoreMap = Map<IDBValidKey, unknown>;

/**
 * Polyfill mínimo de IndexedDB para jsdom (sin dependencia externa).
 */
function installMinimalIndexedDb(): void {
  if (typeof indexedDB !== "undefined") {
    return;
  }

  const databases = new Map<string, { version: number; stores: Map<string, StoreMap> }>();

  class FakeRequest<T> {
    result!: T;
    error: DOMException | null = null;
    onsuccess: ((ev: Event) => void) | null = null;
    onerror: ((ev: Event) => void) | null = null;
    onupgradeneeded: ((ev: IDBVersionChangeEvent) => void) | null = null;

    _succeed(value: T): void {
      this.result = value;
      queueMicrotask(() => this.onsuccess?.(new Event("success")));
    }
  }

  class FakeObjectStore {
    private readonly data: StoreMap;
    constructor(data: StoreMap) {
      this.data = data;
    }
    get(key: IDBValidKey) {
      const req = new FakeRequest<unknown>();
      req._succeed(this.data.get(key));
      return req as unknown as IDBRequest;
    }
    put(value: unknown, key: IDBValidKey) {
      const req = new FakeRequest<IDBValidKey>();
      this.data.set(key, value);
      req._succeed(key);
      return req as unknown as IDBRequest;
    }
    delete(key: IDBValidKey) {
      const req = new FakeRequest<undefined>();
      this.data.delete(key);
      req._succeed(undefined);
      return req as unknown as IDBRequest;
    }
  }

  class FakeTransaction {
    oncomplete: ((ev: Event) => void) | null = null;
    onerror: ((ev: Event) => void) | null = null;
    error: DOMException | null = null;
    private readonly stores: Map<string, StoreMap>;
    constructor(stores: Map<string, StoreMap>) {
      this.stores = stores;
      queueMicrotask(() => {
        queueMicrotask(() => this.oncomplete?.(new Event("complete")));
      });
    }
    objectStore(name: string) {
      const data = this.stores.get(name) ?? new Map();
      this.stores.set(name, data);
      return new FakeObjectStore(data) as unknown as IDBObjectStore;
    }
  }

  class FakeDatabase {
    objectStoreNames = {
      contains: (name: string) => this.stores.has(name),
    };
    name: string;
    version: number;
    private readonly stores: Map<string, StoreMap>;
    constructor(name: string, version: number, stores: Map<string, StoreMap>) {
      this.name = name;
      this.version = version;
      this.stores = stores;
    }
    createObjectStore(name: string) {
      if (!this.stores.has(name)) {
        this.stores.set(name, new Map());
      }
      return {} as IDBObjectStore;
    }
    transaction(storeNames: string | string[], _mode?: IDBTransactionMode) {
      void storeNames;
      return new FakeTransaction(this.stores) as unknown as IDBTransaction;
    }
    close() {
      // no-op
    }
  }

  const fakeIndexedDb = {
    open(name: string, version?: number) {
      const req = new FakeRequest<FakeDatabase>();
      const existing = databases.get(name);
      const nextVersion = version ?? 1;

      queueMicrotask(() => {
        if (!existing) {
          const stores = new Map<string, StoreMap>();
          databases.set(name, { version: nextVersion, stores });
          const db = new FakeDatabase(name, nextVersion, stores);
          req.result = db;
          req.onupgradeneeded?.(new Event("upgradeneeded") as IDBVersionChangeEvent);
          req.onsuccess?.(new Event("success"));
          return;
        }
        const db = new FakeDatabase(name, existing.version, existing.stores);
        req.result = db;
        req.onsuccess?.(new Event("success"));
      });

      return req as unknown as IDBOpenDBRequest;
    },
  };

  Object.defineProperty(globalThis, "indexedDB", {
    configurable: true,
    value: fakeIndexedDb,
  });
}

function bundle(): SpotifyTokenBundle {
  return {
    accessToken: "a",
    refreshToken: "r",
    tokenType: "Bearer",
    scope: ["user-read-private"],
    accessTokenExpiresAt: Date.now() + 1000,
    refreshTokenIssuedAt: Date.now(),
  };
}

describe("IndexedDB auth storage", () => {
  beforeAll(() => {
    installMinimalIndexedDb();
  });

  it("detecta IndexedDB disponible", () => {
    expect(isIndexedDbAvailable()).toBe(true);
  });

  it("guardar/cargar y limpiar", async () => {
    const storage = createIndexedDbAuthStorage();
    await storage.clear();
    expect(await storage.load()).toBeNull();
    await storage.save(bundle());
    expect((await storage.load())?.refreshToken).toBe("r");
    await storage.clear();
    expect(await storage.load()).toBeNull();
  });

  it("sesión corrupta se descarta", async () => {
    const storage = createIndexedDbAuthStorage();
    await storage.save(bundle());
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("desk-dock-auth", 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("sessions", "readwrite");
        tx.objectStore("sessions").put(
          { schemaVersion: 1, bundle: { broken: true } },
          "spotify-token-bundle",
        );
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
    });
    expect(await storage.load()).toBeNull();
  });

  it("versión de esquema distinta se ignora", async () => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("desk-dock-auth", 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("sessions", "readwrite");
        tx.objectStore("sessions").put(
          { schemaVersion: 99, bundle: bundle() },
          "spotify-token-bundle",
        );
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
    });
    const storage = createIndexedDbAuthStorage();
    expect(await storage.load()).toBeNull();
  });

  it("sin IndexedDB load devuelve null", async () => {
    const original = globalThis.indexedDB;
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      get() {
        throw new Error("blocked");
      },
    });
    try {
      const storage = createIndexedDbAuthStorage();
      expect(await storage.load()).toBeNull();
    } finally {
      Object.defineProperty(globalThis, "indexedDB", {
        configurable: true,
        value: original,
      });
    }
  });
});
