import { EmptyState } from "@/components/EmptyState/EmptyState";
import type { DockUiStatus } from "@/player/player.types";

export interface DockStatusPanelProps {
  status: DockUiStatus;
  errorMessage: string | null;
  onRetry: () => void;
}

export function DockStatusPanel({ status, errorMessage, onRetry }: DockStatusPanelProps) {
  switch (status) {
    case "loading":
      return (
        <EmptyState
          title="Cargando dock"
          description="Obteniendo el estado de reproducción simulado."
        />
      );
    case "empty":
      return (
        <EmptyState
          title="Nada reproduciéndose"
          description="No hay una pista activa en este momento. Inicia una playlist rápida o pulsa reproducir."
          actionLabel="Reintentar"
          onAction={onRetry}
        />
      );
    case "no-device":
      return (
        <EmptyState
          title="Sin dispositivo disponible"
          description="No se detectó ningún dispositivo Spotify Connect. Abre Spotify en otro aparato y vuelve a intentar."
          actionLabel="Buscar de nuevo"
          onAction={onRetry}
        />
      );
    case "restricted":
      return (
        <EmptyState
          title="Dispositivo restringido"
          description="El dispositivo activo no permite control remoto completo. Elige otro dispositivo disponible."
          actionLabel="Actualizar"
          onAction={onRetry}
        />
      );
    case "offline":
      return (
        <EmptyState
          title="Sin conexión"
          description="El dock está sin red. Comprueba el Wi‑Fi del teléfono para continuar."
          actionLabel="Reintentar"
          onAction={onRetry}
        />
      );
    case "error":
      return (
        <EmptyState
          title="Interrupción temporal"
          description={
            errorMessage ??
            "No se pudo actualizar el estado. Puedes reintentarlo en unos segundos."
          }
          actionLabel="Reintentar"
          onAction={onRetry}
        />
      );
    case "unauthenticated":
      return (
        <EmptyState
          title="Sesión de Spotify no conectada"
          description="La autenticación real llegará en el Sprint 1. Mientras tanto puedes cambiar el escenario en el panel de desarrollo."
          actionLabel="Reintentar"
          onAction={onRetry}
        />
      );
    default:
      return null;
  }
}
