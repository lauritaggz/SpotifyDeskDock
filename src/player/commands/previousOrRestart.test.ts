import { describe, expect, it } from "vitest";

import { resolvePreviousIntent } from "@/player/commands/previousOrRestart";

describe("resolvePreviousIntent", () => {
  it("progreso 45s → seek-zero", () => {
    expect(
      resolvePreviousIntent({
        progressMs: 45_000,
        canSeek: true,
        canSkipPrevious: true,
        hasContent: true,
        seekInFlight: false,
      }),
    ).toBe("seek-zero");
  });

  it("progreso 2s → previous", () => {
    expect(
      resolvePreviousIntent({
        progressMs: 2000,
        canSeek: true,
        canSkipPrevious: true,
        hasContent: true,
        seekInFlight: false,
      }),
    ).toBe("previous");
  });

  it("seek en vuelo → queue-previous", () => {
    expect(
      resolvePreviousIntent({
        progressMs: 45_000,
        canSeek: true,
        canSkipPrevious: true,
        hasContent: true,
        seekInFlight: true,
      }),
    ).toBe("queue-previous");
  });

  it("canSeek false → previous", () => {
    expect(
      resolvePreviousIntent({
        progressMs: 45_000,
        canSeek: false,
        canSkipPrevious: true,
        hasContent: true,
        seekInFlight: false,
      }),
    ).toBe("previous");
  });

  it("ambas capacidades false → none", () => {
    expect(
      resolvePreviousIntent({
        progressMs: 45_000,
        canSeek: false,
        canSkipPrevious: false,
        hasContent: true,
        seekInFlight: false,
      }),
    ).toBe("none");
  });
});
