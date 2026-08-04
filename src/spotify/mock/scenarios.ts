export type MockScenario =
  | "playing"
  | "paused"
  | "empty"
  | "no-device"
  | "restricted"
  | "incomplete"
  | "error"
  | "unauthenticated"
  | "loading";

export const MOCK_SCENARIOS: readonly MockScenario[] = [
  "playing",
  "paused",
  "empty",
  "no-device",
  "restricted",
  "incomplete",
  "error",
  "unauthenticated",
  "loading",
] as const;

const STORAGE_KEY = "sdd-mock-scenario";

export function isMockScenario(value: string): value is MockScenario {
  return (MOCK_SCENARIOS as readonly string[]).includes(value);
}

export function getScenarioFromSearch(search: string): MockScenario | null {
  const params = new URLSearchParams(search);
  const value = params.get("scenario");
  if (value && isMockScenario(value)) {
    return value;
  }
  return null;
}

export function readStoredScenario(): MockScenario | null {
  try {
    const value = sessionStorage.getItem(STORAGE_KEY);
    if (value && isMockScenario(value)) {
      return value;
    }
  } catch {
    // sessionStorage puede fallar en modos restringidos
  }
  return null;
}

export function storeScenario(scenario: MockScenario): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, scenario);
  } catch {
    // ignore
  }
}

export function resolveInitialScenario(fallback: string): MockScenario {
  if (typeof window !== "undefined") {
    const fromUrl = getScenarioFromSearch(window.location.search);
    if (fromUrl) {
      return fromUrl;
    }
    const stored = readStoredScenario();
    if (stored) {
      return stored;
    }
  }
  return isMockScenario(fallback) ? fallback : "playing";
}
