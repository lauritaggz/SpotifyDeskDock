import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useRef } from "react";

import { ComputerIcon, SpeakerIcon, TvIcon } from "@/components/icons";
import type { DeviceType, SpotifyDevice } from "@/spotify/types";

import styles from "./DevicePopover.module.css";

export interface DevicePopoverProps {
  id: string;
  open: boolean;
  devices: SpotifyDevice[];
  activeDeviceId: string | null;
  transferDisabled?: boolean;
  transferringDeviceId?: string | null;
  emptyMessage?: string;
  onSelect: (deviceId: string | null) => void;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLElement | null>;
}

function glyph(type: DeviceType) {
  switch (type) {
    case "speaker":
      return <SpeakerIcon />;
    case "tv":
      return <TvIcon />;
    default:
      return <ComputerIcon />;
  }
}

export function DevicePopover({
  id,
  open,
  devices,
  activeDeviceId,
  transferDisabled = false,
  transferringDeviceId = null,
  emptyMessage = "No hay dispositivos disponibles",
  onSelect,
  onClose,
  anchorRef,
}: DevicePopoverProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || anchorRef.current?.contains(target)) {
        return;
      }
      onClose();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, anchorRef]);

  useEffect(() => {
    if (open) {
      const first = menuRef.current?.querySelector<HTMLButtonElement>("button");
      first?.focus();
    }
  }, [open]);

  if (!open) {
    return null;
  }

  const onMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    );
    const index = buttons.findIndex((button) => button === document.activeElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      buttons[(index + 1) % buttons.length]?.focus();
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      buttons[(index - 1 + buttons.length) % buttons.length]?.focus();
    }
    if (event.key === "Home") {
      event.preventDefault();
      buttons[0]?.focus();
    }
    if (event.key === "End") {
      event.preventDefault();
      buttons[buttons.length - 1]?.focus();
    }
  };

  return (
    <div
      id={id}
      ref={menuRef}
      className={styles.menu}
      role="menu"
      aria-label="Dispositivos disponibles"
      onKeyDown={onMenuKeyDown}
      data-testid="device-popover"
    >
      {devices.length === 0 ? (
        <div className={styles.empty} data-testid="devices-empty">
          <p className={styles.emptyTitle}>{emptyMessage}</p>
          <p className={styles.emptyCopy}>
            Abre Spotify en tu PC, teléfono, TV o parlante y vuelve a intentarlo.
          </p>
        </div>
      ) : (
        devices.map((device, index) => {
          const key = device.id ?? `device-${index}`;
          const active = device.id !== null && device.id === activeDeviceId;
          const connecting =
            transferringDeviceId !== null && device.id === transferringDeviceId;
          const blocked =
            device.isRestricted ||
            transferDisabled ||
            active ||
            device.id === null ||
            connecting;
          const detail = [
            device.type,
            device.isRestricted ? "restringido" : null,
            connecting ? "Conectando…" : null,
            device.volumePercent !== null ? `${device.volumePercent}%` : null,
          ]
            .filter(Boolean)
            .join(" · ");

          return (
            <button
              key={key}
              type="button"
              role="menuitemradio"
              aria-checked={active}
              aria-busy={connecting || undefined}
              className={`${styles.item} ${active ? styles.active : ""}`}
              disabled={blocked}
              title={
                transferDisabled
                  ? "Disponible solo con Spotify conectado"
                  : device.isRestricted
                    ? "Dispositivo restringido"
                    : device.id === null
                      ? "Dispositivo sin identificador"
                      : active
                        ? "Dispositivo activo"
                        : connecting
                          ? "Esperando confirmación de Spotify…"
                          : device.name
              }
              onClick={() => {
                if (transferDisabled || !device.id || active || device.isRestricted) {
                  return;
                }
                onSelect(device.id);
              }}
              data-testid={`device-${device.id ?? index}`}
            >
              {glyph(device.type)}
              <span className={styles.name}>
                {connecting ? `${device.name} · Conectando…` : device.name}
                {detail ? (
                  <span className={styles.meta} data-testid="device-meta">
                    {detail}
                  </span>
                ) : null}
              </span>
              <span className={styles.check} aria-hidden="true">
                {active ? "✓" : ""}
              </span>
            </button>
          );
        })
      )}
      {transferDisabled ? (
        <p className={styles.hint} data-testid="transfer-disabled-hint">
          Disponible solo con Spotify conectado
        </p>
      ) : null}
    </div>
  );
}
