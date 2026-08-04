import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { createIncompleteState, createPlayingState } from "@/spotify/mock/fixtures";
import { parsePlaybackState } from "@/spotify/mock/parsePlayback";

const API = "/api/mock/spotify/me/player";

const server = setupServer(http.get(API, () => HttpResponse.json(createPlayingState())));

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("MSW integración playback", () => {
  it("reproduce respuesta normal", async () => {
    const response = await fetch(API);
    expect(response.status).toBe(200);
    const json: unknown = await response.json();
    const state = parsePlaybackState(json);
    expect(state?.item?.title).toBe("One More Time");
    expect(state?.isPlaying).toBe(true);
  });

  it("maneja respuesta vacía 204", async () => {
    server.use(http.get(API, () => new HttpResponse(null, { status: 204 })));
    const response = await fetch(API);
    expect(response.status).toBe(204);
    expect(response.body).toBeNull();
  });

  it("maneja error de servidor", async () => {
    server.use(
      http.get(API, () =>
        HttpResponse.json({ error: { message: "fail" } }, { status: 503 }),
      ),
    );
    const response = await fetch(API);
    expect(response.status).toBe(503);
  });

  it("parsea datos incompletos", async () => {
    server.use(http.get(API, () => HttpResponse.json(createIncompleteState())));
    const response = await fetch(API);
    const json: unknown = await response.json();
    const state = parsePlaybackState(json);
    expect(state?.item?.title).toBeNull();
    expect(state?.item?.artists).toEqual([]);
    expect(state?.device?.id).toBeNull();
  });
});
