import { describe, expect, it } from "vitest";

import { mapSpotifyProfile } from "@/spotify/profile.mapper";

describe("profile.mapper", () => {
  it("mapea respuesta completa", () => {
    const profile = mapSpotifyProfile({
      id: "user1",
      display_name: "Laura",
      product: "premium",
      country: "ES",
      images: [{ url: "https://i.scdn.co/image/abc" }],
      external_urls: { spotify: "https://open.spotify.com/user/user1" },
    });
    expect(profile).toEqual({
      id: "user1",
      displayName: "Laura",
      product: "premium",
      country: "ES",
      imageUrl: "https://i.scdn.co/image/abc",
      externalUrl: "https://open.spotify.com/user/user1",
    });
  });

  it("tolera account_id como identificador principal", () => {
    const profile = mapSpotifyProfile({
      account_id: "acc-9",
      id: "legacy",
      display_name: null,
      images: [],
    });
    expect(profile.id).toBe("acc-9");
    expect(profile.displayName).toBeNull();
  });

  it("tolera campos nulos y avatar ausente", () => {
    const profile = mapSpotifyProfile({
      id: "user2",
      display_name: null,
      product: null,
      images: [],
    });
    expect(profile.displayName).toBeNull();
    expect(profile.product).toBeNull();
    expect(profile.imageUrl).toBeNull();
  });

  it("falla sin id", () => {
    expect(() => mapSpotifyProfile({ display_name: "x" })).toThrow(/id/);
  });
});
