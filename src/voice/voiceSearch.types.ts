/**
 * Contrato de búsqueda por voz.
 * Sprint futuro: Web Speech API u otro proveedor real.
 * Sprint 0.5: implementación mock.
 */
export interface VoiceSearchProvider {
  isSupported(): boolean;
  startListening(): Promise<string>;
  stopListening(): void;
}

export type VoiceDialogState = "idle" | "listening" | "recognized" | "unsupported";
