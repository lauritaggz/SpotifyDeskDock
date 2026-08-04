import { describe, expect, it } from "vitest";

import { SpotifyApiClient } from "@/spotify/spotifyApiClient";
import { responseHasBody } from "@/spotify/spotifyHelpers";

describe("responseHasBody", () => {
  it("204/205 / content-length 0 → false", () => {
    expect(responseHasBody(new Response(null, { status: 204 }))).toBe(false);
    expect(responseHasBody(new Response(null, { status: 205 }))).toBe(false);
    expect(
      responseHasBody(
        new Response("", { status: 200, headers: { "content-length": "0" } }),
      ),
    ).toBe(false);
  });
});

describe("requestEmpty / comandos 204", () => {
  it("no parsea JSON en éxito y no lanza invalid_json", async () => {
    let bodyReads = 0;
    const client = new SpotifyApiClient({
      getAccessToken: async () => "tok",
      fetchImpl: async () =>
        ({
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "text/plain" }),
          text: async () => {
            bodyReads += 1;
            return "not-json";
          },
        }) as Response,
    });
    await expect(client.pause()).resolves.toBeUndefined();
    expect(bodyReads).toBe(0);
  });

  it("204 sin body es éxito", async () => {
    const client = new SpotifyApiClient({
      getAccessToken: async () => "tok",
      fetchImpl: async () => new Response(null, { status: 204 }),
    });
    await expect(client.resume()).resolves.toBeUndefined();
  });
});
