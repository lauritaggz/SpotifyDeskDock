import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { SpotifyApiClient } from "@/spotify/spotifyApiClient";

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function client(token = "tok") {
  return new SpotifyApiClient({
    getAccessToken: async () => token,
    onUnauthorized: async () => undefined,
  });
}

const trackBody = {
  is_playing: true,
  progress_ms: 5000,
  shuffle_state: false,
  repeat_state: "off",
  item: {
    type: "track",
    id: "t1",
    name: "Song",
    duration_ms: 200_000,
    artists: [{ name: "Artist" }],
    album: {
      name: "Album",
      images: [{ url: "https://i.scdn.co/img.jpg", width: 300, height: 300 }],
    },
  },
  device: {
    id: "d1",
    name: "PC",
    type: "Computer",
    is_active: true,
    volume_percent: 40,
  },
};

describe("SpotifyApiClient player (MSW)", () => {
  it("track reproduciendo", async () => {
    server.use(
      http.get("https://api.spotify.com/v1/me/player", () =>
        HttpResponse.json(trackBody),
      ),
    );
    const result = await client().getPlaybackState();
    expect(result.kind).toBe("active");
    if (result.kind === "active") {
      expect(result.playback.content?.title).toBe("Song");
      expect(result.playback.isPlaying).toBe(true);
    }
  });

  it("track pausado", async () => {
    server.use(
      http.get("https://api.spotify.com/v1/me/player", () =>
        HttpResponse.json({ ...trackBody, is_playing: false }),
      ),
    );
    const result = await client().getPlaybackState();
    expect(result.kind).toBe("active");
    if (result.kind === "active") {
      expect(result.playback.isPlaying).toBe(false);
    }
  });

  it("episodio", async () => {
    server.use(
      http.get("https://api.spotify.com/v1/me/player", () =>
        HttpResponse.json({
          is_playing: true,
          item: {
            type: "episode",
            name: "Ep 1",
            duration_ms: 1000,
            show: { name: "Show", publisher: "Pub" },
          },
        }),
      ),
    );
    const result = await client().getPlaybackState();
    expect(result.kind).toBe("active");
    if (result.kind === "active") {
      expect(result.playback.content?.type).toBe("episode");
    }
  });

  it("204 no es error", async () => {
    server.use(
      http.get(
        "https://api.spotify.com/v1/me/player",
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    const result = await client().getPlaybackState();
    expect(result).toEqual({ kind: "none" });
  });

  it("item null", async () => {
    server.use(
      http.get("https://api.spotify.com/v1/me/player", () =>
        HttpResponse.json({ is_playing: false, item: null, device: { name: "X" } }),
      ),
    );
    const result = await client().getPlaybackState();
    expect(result.kind).toBe("active");
    if (result.kind === "active") {
      expect(result.playback.content).toBeNull();
    }
  });

  it("devices normal y vacía", async () => {
    server.use(
      http.get("https://api.spotify.com/v1/me/player/devices", () =>
        HttpResponse.json({
          devices: [
            {
              id: "d1",
              name: "Active",
              type: "Computer",
              is_active: true,
              volume_percent: 10,
            },
          ],
        }),
      ),
    );
    expect((await client().getAvailableDevices())[0]?.name).toBe("Active");

    server.use(
      http.get("https://api.spotify.com/v1/me/player/devices", () =>
        HttpResponse.json({ devices: [] }),
      ),
    );
    expect(await client().getAvailableDevices()).toEqual([]);
  });

  it("401 + refresh + retry", async () => {
    let calls = 0;
    let refreshed = 0;
    server.use(
      http.get("https://api.spotify.com/v1/me/player", () => {
        calls += 1;
        if (calls === 1) {
          return HttpResponse.json({ error: "unauthorized" }, { status: 401 });
        }
        return HttpResponse.json(trackBody);
      }),
    );
    const api = new SpotifyApiClient({
      getAccessToken: async () => "tok",
      onUnauthorized: async () => {
        refreshed += 1;
      },
    });
    const result = await api.getPlaybackState();
    expect(refreshed).toBe(1);
    expect(calls).toBe(2);
    expect(result.kind).toBe("active");
  });

  it("403 / 429 / 500 / body vacío / JSON inválido", async () => {
    server.use(
      http.get("https://api.spotify.com/v1/me/player", () =>
        HttpResponse.json({ error: { message: "forbidden" } }, { status: 403 }),
      ),
    );
    await expect(client().getPlaybackState()).rejects.toMatchObject({
      code: "forbidden",
    });

    server.use(
      http.get("https://api.spotify.com/v1/me/player", () =>
        HttpResponse.json(
          { error: { message: "slow down" } },
          { status: 429, headers: { "Retry-After": "12" } },
        ),
      ),
    );
    await expect(client().getPlaybackState()).rejects.toMatchObject({
      code: "rate_limited",
      retryAfterSeconds: 12,
    });

    server.use(
      http.get("https://api.spotify.com/v1/me/player", () =>
        HttpResponse.json({ error: "x" }, { status: 500 }),
      ),
    );
    await expect(client().getPlaybackState()).rejects.toMatchObject({
      code: "server_error",
    });

    server.use(
      http.get(
        "https://api.spotify.com/v1/me/player",
        () => new HttpResponse("", { status: 200 }),
      ),
    );
    expect(await client().getPlaybackState()).toEqual({ kind: "none" });

    server.use(
      http.get(
        "https://api.spotify.com/v1/me/player",
        () => new HttpResponse("{not-json", { status: 200 }),
      ),
    );
    await expect(client().getPlaybackState()).rejects.toMatchObject({
      code: "invalid_json",
    });
  });

  it("abort", async () => {
    server.use(
      http.get("https://api.spotify.com/v1/me/player", async () => {
        await new Promise((r) => setTimeout(r, 500));
        return HttpResponse.json(trackBody);
      }),
    );
    const controller = new AbortController();
    const pending = client().getPlaybackState({ signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ code: "aborted" });
  });

  it("comandos write 204 sin body", async () => {
    const hits: string[] = [];
    server.use(
      http.put("https://api.spotify.com/v1/me/player/play", ({ request }) => {
        hits.push(`play:${request.url}`);
        return new HttpResponse(null, { status: 204 });
      }),
      http.put("https://api.spotify.com/v1/me/player/pause", () => {
        hits.push("pause");
        return new HttpResponse(null, { status: 204 });
      }),
      http.post("https://api.spotify.com/v1/me/player/next", () => {
        hits.push("next");
        return new HttpResponse(null, { status: 204 });
      }),
      http.post("https://api.spotify.com/v1/me/player/previous", () => {
        hits.push("previous");
        return new HttpResponse(null, { status: 204 });
      }),
      http.put("https://api.spotify.com/v1/me/player/seek", ({ request }) => {
        hits.push(`seek:${new URL(request.url).searchParams.get("position_ms")}`);
        return new HttpResponse(null, { status: 204 });
      }),
      http.put("https://api.spotify.com/v1/me/player/volume", ({ request }) => {
        hits.push(`volume:${new URL(request.url).searchParams.get("volume_percent")}`);
        return new HttpResponse(null, { status: 204 });
      }),
      http.put("https://api.spotify.com/v1/me/player/shuffle", ({ request }) => {
        hits.push(`shuffle:${new URL(request.url).searchParams.get("state")}`);
        return new HttpResponse(null, { status: 204 });
      }),
      http.put("https://api.spotify.com/v1/me/player/repeat", ({ request }) => {
        hits.push(`repeat:${new URL(request.url).searchParams.get("state")}`);
        return new HttpResponse(null, { status: 204 });
      }),
      http.put("https://api.spotify.com/v1/me/player", async ({ request }) => {
        const body = (await request.json()) as { device_ids: string[] };
        hits.push(`transfer:${body.device_ids.join(",")}`);
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const api = client();
    await api.resume();
    await api.pause();
    await api.next();
    await api.previous();
    await api.seek(2500);
    await api.setVolume(33);
    await api.setShuffle(true);
    await api.setRepeat("track");
    await api.transferPlayback("dev-x");

    expect(hits).toEqual([
      "play:https://api.spotify.com/v1/me/player/play",
      "pause",
      "next",
      "previous",
      "seek:2500",
      "volume:33",
      "shuffle:true",
      "repeat:track",
      "transfer:dev-x",
    ]);
  });

  it("comando 401 + refresh + retry / 403 / 404 / 429 / 500", async () => {
    let playCalls = 0;
    let refreshed = 0;
    server.use(
      http.put("https://api.spotify.com/v1/me/player/play", () => {
        playCalls += 1;
        if (playCalls === 1) {
          return HttpResponse.json({ error: "unauthorized" }, { status: 401 });
        }
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const api = new SpotifyApiClient({
      getAccessToken: async () => "tok",
      onUnauthorized: async () => {
        refreshed += 1;
      },
    });
    await api.resume();
    expect(playCalls).toBe(2);
    expect(refreshed).toBe(1);

    server.use(
      http.put("https://api.spotify.com/v1/me/player/pause", () =>
        HttpResponse.json(
          { error: { message: "Premium required", reason: "PREMIUM_REQUIRED" } },
          { status: 403 },
        ),
      ),
    );
    await expect(client().pause()).rejects.toMatchObject({
      code: "forbidden",
      status: 403,
    });

    server.use(
      http.put("https://api.spotify.com/v1/me/player", () =>
        HttpResponse.json({ error: { message: "gone" } }, { status: 404 }),
      ),
    );
    await expect(client().transferPlayback("missing")).rejects.toMatchObject({
      status: 404,
      userMessage: expect.stringContaining("dispositivo"),
    });

    server.use(
      http.post("https://api.spotify.com/v1/me/player/next", () =>
        HttpResponse.json(
          { error: { message: "slow" } },
          { status: 429, headers: { "Retry-After": "5" } },
        ),
      ),
    );
    await expect(client().next()).rejects.toMatchObject({
      code: "rate_limited",
      retryAfterSeconds: 5,
    });

    server.use(
      http.put("https://api.spotify.com/v1/me/player/volume", () =>
        HttpResponse.json({ error: "x" }, { status: 500 }),
      ),
    );
    await expect(client().setVolume(10)).rejects.toMatchObject({ code: "server_error" });
  });

  it("no envía endpoints fuera de alcance", async () => {
    const paths: string[] = [];
    server.use(
      http.all("https://api.spotify.com/v1/*", ({ request }) => {
        paths.push(new URL(request.url).pathname);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const api = client();
    await api.resume();
    await api.pause();
    await api.next();
    await api.previous();
    await api.seek(1);
    await api.setVolume(1);
    await api.setShuffle(false);
    await api.setRepeat("off");
    await api.transferPlayback("d1");
    expect(paths.every((p) => !/queue|search|library|playlists/.test(p))).toBe(true);
  });
});
