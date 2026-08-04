import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
} from "react";

import styles from "./VoiceSearchDialog.module.css";

export interface VoiceSearchDialogProps {
  open: boolean;
  statusText: string;
  recognizedText: string;
  onCancel: () => void;
  onConfirm: () => void;
  title?: string;
  description?: string;
}

export function VoiceSearchDialog({
  open,
  statusText,
  recognizedText,
  onCancel,
  onConfirm,
  title = "¿Qué quieres escuchar?",
  description = "La búsqueda por voz convertirá tu frase a texto antes de consultar canciones, artistas o playlists.",
}: VoiceSearchDialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    previousFocus.current = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();

    return () => {
      previousFocus.current?.focus();
    };
  }, [open]);

  const onKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) {
        return;
      }

      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) {
        return;
      }

      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    },
    [onCancel],
  );

  if (!open) {
    return null;
  }

  return (
    <div
      className={styles.backdrop}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
      data-testid="voice-dialog"
    >
      <div
        ref={dialogRef}
        className={styles.card}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
      >
        <div className={styles.ring} aria-hidden="true">
          <MicGlyph />
        </div>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <p className={styles.description}>{description}</p>
        <div
          className={styles.recognized}
          aria-live="polite"
          data-testid="voice-recognized"
        >
          {recognizedText || statusText}
        </div>
        <div className={styles.actions}>
          <button
            ref={cancelRef}
            type="button"
            className={styles.secondary}
            onClick={onCancel}
            data-testid="voice-cancel"
          >
            Cancelar
          </button>
          <button
            type="button"
            className={styles.primary}
            onClick={onConfirm}
            data-testid="voice-confirm"
          >
            Buscar
          </button>
        </div>
      </div>
    </div>
  );
}

function MicGlyph(): ReactNode {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect
        x="9"
        y="3"
        width="6"
        height="11"
        rx="3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
