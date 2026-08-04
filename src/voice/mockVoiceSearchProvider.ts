import type { VoiceSearchProvider } from "@/voice/voiceSearch.types";

const MOCK_PHRASE = "Pon música de Arctic Monkeys";

/**
 * Proveedor mock de voz. No usa APIs del navegador.
 * `forceUnsupported` permite probar degradación progresiva en tests.
 */
export function createMockVoiceSearchProvider(options?: {
  forceUnsupported?: boolean;
  delayMs?: number;
  phrase?: string;
}): VoiceSearchProvider {
  let timer: number | null = null;
  let rejectPending: ((reason?: unknown) => void) | null = null;

  return {
    isSupported() {
      return !(options?.forceUnsupported ?? false);
    },

    startListening() {
      if (!this.isSupported()) {
        return Promise.reject(new Error("La búsqueda por voz no está disponible."));
      }

      this.stopListening();

      return new Promise<string>((resolve, reject) => {
        rejectPending = reject;
        timer = window.setTimeout(() => {
          timer = null;
          rejectPending = null;
          resolve(options?.phrase ?? MOCK_PHRASE);
        }, options?.delayMs ?? 1200);
      });
    },

    stopListening() {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
      if (rejectPending) {
        rejectPending(new DOMException("Listening aborted", "AbortError"));
        rejectPending = null;
      }
    },
  };
}
