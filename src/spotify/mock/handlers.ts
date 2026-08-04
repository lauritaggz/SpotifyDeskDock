import { http, HttpResponse } from "msw";

import {
  createIncompleteState,
  createPausedState,
  createPlayingState,
  MOCK_DEVICES,
} from "@/spotify/mock/fixtures";
import { getActiveMockScenario } from "@/spotify/mock/mockSpotifyClient";

const API_BASE = "/api/mock/spotify";

export const mockHandlers = [
  http.get(`${API_BASE}/me/player`, () => {
    const scenario = getActiveMockScenario();

    switch (scenario) {
      case "empty":
        return new HttpResponse(null, { status: 204 });
      case "error":
        return HttpResponse.json(
          { error: { message: "Service unavailable" } },
          { status: 503 },
        );
      case "unauthenticated":
        return HttpResponse.json({ error: { message: "Unauthorized" } }, { status: 401 });
      case "paused":
        return HttpResponse.json(createPausedState());
      case "incomplete":
        return HttpResponse.json(createIncompleteState());
      case "no-device":
        return HttpResponse.json(createPlayingState({ device: null }));
      case "playing":
      default:
        return HttpResponse.json(createPlayingState());
    }
  }),

  http.get(`${API_BASE}/me/player/devices`, () => {
    const scenario = getActiveMockScenario();

    if (scenario === "error") {
      return HttpResponse.json(
        { error: { message: "Service unavailable" } },
        { status: 503 },
      );
    }

    if (scenario === "unauthenticated") {
      return HttpResponse.json({ error: { message: "Unauthorized" } }, { status: 401 });
    }

    if (scenario === "no-device") {
      return HttpResponse.json({ devices: [] });
    }

    return HttpResponse.json({ devices: MOCK_DEVICES });
  }),
];
