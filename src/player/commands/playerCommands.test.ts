import { describe, expect, it, vi } from "vitest";

import { nextRepeatState } from "@/player/commands/commandErrors";
import { PlayerCommandQueue } from "@/player/commands/commandQueue";
import { SpotifyApiClient } from "@/spotify/spotifyApiClient";

describe("player command request builders", () => {
  it("resume sin body y demás comandos", async () => {
    const calls: Array<{ url: string; method: string; body: string | null }> = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      calls.push({
        url: String(input),
        method: (init?.method ?? "GET").toUpperCase(),
        body: typeof init?.body === "string" ? init.body : null,
      });
      return new Response(null, { status: 204 });
    };
    const client = new SpotifyApiClient({
      getAccessToken: async () => "tok",
      fetchImpl,
    });

    await client.resume();
    await client.pause({ deviceId: "d1" });
    await client.next();
    await client.previous();
    await client.seek(1500.9);
    await client.setVolume(150);
    await client.setShuffle(true);
    await client.setRepeat("context");
    await client.transferPlayback("dev-9");

    expect(calls[0]).toMatchObject({
      method: "PUT",
      url: expect.stringContaining("/me/player/play"),
      body: null,
    });
    expect(calls[1]?.url).toContain("device_id=d1");
    expect(calls[2]?.method).toBe("POST");
    expect(calls[3]?.method).toBe("POST");
    expect(calls[4]?.url).toContain("position_ms=1500");
    expect(calls[5]?.url).toContain("volume_percent=100");
    expect(calls[6]?.url).toContain("state=true");
    expect(calls[7]?.url).toContain("state=context");
    expect(calls[8]?.body).toBe(JSON.stringify({ device_ids: ["dev-9"] }));
  });

  it("rechaza device ID vacío en transfer", async () => {
    const client = new SpotifyApiClient({
      getAccessToken: async () => "tok",
      fetchImpl: async () => new Response(null, { status: 204 }),
    });
    await expect(client.transferPlayback("")).rejects.toMatchObject({ status: 400 });
  });

  it("no parsea body 204", async () => {
    let bodyRead = false;
    const client = new SpotifyApiClient({
      getAccessToken: async () => "tok",
      fetchImpl: async () =>
        ({
          status: 204,
          ok: true,
          headers: new Headers(),
          text: async () => {
            bodyRead = true;
            return "should-not-parse";
          },
        }) as Response,
    });
    await expect(client.pause()).resolves.toBeUndefined();
    expect(bodyRead).toBe(false);
  });
});

describe("PlayerCommandQueue", () => {
  it("serializa y coalesce seek", async () => {
    const executed: number[] = [];
    const queue = new PlayerCommandQueue();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const blocker = queue.enqueue({
      type: "pause",
      execute: async () => {
        await gate;
      },
    });
    const p1 = queue.enqueue({
      type: "seek",
      coalesceKey: "seek",
      execute: async () => {
        executed.push(1);
      },
    });
    const p2 = queue.enqueue({
      type: "seek",
      coalesceKey: "seek",
      execute: async () => {
        executed.push(2);
      },
    });
    release();
    await Promise.all([blocker, p1, p2]);
    expect(executed).toEqual([2]);
  });

  it("evita doble next en vuelo", async () => {
    let resolveFirst!: () => void;
    const firstGate = new Promise<void>((r) => {
      resolveFirst = r;
    });
    const queue = new PlayerCommandQueue();
    let count = 0;
    const a = queue.enqueue({
      type: "next",
      execute: async () => {
        count += 1;
        await firstGate;
      },
    });
    const b = queue.enqueue({
      type: "next",
      execute: async () => {
        count += 1;
      },
    });
    resolveFirst();
    await Promise.all([a, b]);
    expect(count).toBe(1);
  });

  it("volume coalesce conserva el último", async () => {
    const executed: number[] = [];
    const queue = new PlayerCommandQueue();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const blocker = queue.enqueue({
      type: "pause",
      execute: async () => {
        await gate;
      },
    });
    void queue.enqueue({
      type: "volume",
      coalesceKey: "volume",
      execute: async () => {
        executed.push(10);
      },
    });
    void queue.enqueue({
      type: "volume",
      coalesceKey: "volume",
      execute: async () => {
        executed.push(55);
      },
    });
    release();
    await blocker;
    await queue.enqueue({
      type: "resume",
      execute: async () => undefined,
    });
    expect(executed).toEqual([55]);
  });

  it("no ejecuta tras dispose/logout", async () => {
    const queue = new PlayerCommandQueue();
    queue.dispose();
    await expect(
      queue.enqueue({
        type: "pause",
        execute: async () => undefined,
      }),
    ).rejects.toThrow(/disposed/);
  });
});

describe("nextRepeatState", () => {
  it("ciclo y salta estados no permitidos", () => {
    expect(nextRepeatState("off", true, true)).toBe("context");
    expect(nextRepeatState("context", true, true)).toBe("track");
    expect(nextRepeatState("track", true, true)).toBe("off");
    expect(nextRepeatState("off", false, true)).toBe("track");
    expect(nextRepeatState("off", false, false)).toBe("off");
  });
});

describe("401 refresh retry en comandos", () => {
  it("reintenta una vez", async () => {
    let calls = 0;
    let refreshed = 0;
    const client = new SpotifyApiClient({
      getAccessToken: async () => "tok",
      onUnauthorized: async () => {
        refreshed += 1;
      },
      fetchImpl: async () => {
        calls += 1;
        if (calls === 1) {
          return new Response("{}", { status: 401 });
        }
        return new Response(null, { status: 204 });
      },
    });
    await client.resume();
    expect(calls).toBe(2);
    expect(refreshed).toBe(1);
  });
});

void vi;
