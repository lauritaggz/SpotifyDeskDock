import { setupWorker } from "msw/browser";

import { mockHandlers } from "@/spotify/mock/handlers";

export async function startMockWorker(): Promise<void> {
  if (!import.meta.env.DEV) {
    return;
  }

  const worker = setupWorker(...mockHandlers);
  await worker.start({
    onUnhandledRequest: "bypass",
    quiet: true,
  });
}
