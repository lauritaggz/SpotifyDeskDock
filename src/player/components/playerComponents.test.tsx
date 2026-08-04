import { fireEvent } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";

import { EmptyState } from "@/components/EmptyState/EmptyState";
import { Slider } from "@/components/Slider/Slider";
import { DevicePopover } from "@/devices/components/DevicePopover";
import { OrientationGate } from "@/layouts/DockLayout/OrientationGate";
import { PlaybackControls } from "@/player/components/PlaybackControls";
import { LikedSongsShortcut } from "@/playlists/components/LikedSongsShortcut";
import { PlaylistCarousel } from "@/playlists/components/PlaylistCarousel";
import {
  MOCK_DEVICES,
  MOCK_PLAYLISTS,
  toDockPlaylistShortcut,
} from "@/spotify/mock/fixtures";
import { renderWithProviders, screen, userEvent, waitFor } from "@/test/test-utils";
import { VoiceSearchDialog } from "@/voice/components/VoiceSearchDialog";
import { createMockVoiceSearchProvider } from "@/voice/mockVoiceSearchProvider";

describe("PlaybackControls", () => {
  it("expone nombre accesible para play/pausa", async () => {
    const user = userEvent.setup();
    const onTogglePlay = vi.fn();

    renderWithProviders(
      <PlaybackControls
        isPlaying={false}
        shuffle={false}
        repeat="off"
        voiceSupported
        onTogglePlay={onTogglePlay}
        onPrevious={vi.fn()}
        onNext={vi.fn()}
        onToggleShuffle={vi.fn()}
        onCycleRepeat={vi.fn()}
        onVoiceSearch={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Reproducir" }));
    expect(onTogglePlay).toHaveBeenCalledOnce();
  });

  it("muestra Pausar cuando está reproduciendo", () => {
    renderWithProviders(
      <PlaybackControls
        isPlaying
        shuffle={false}
        repeat="off"
        voiceSupported
        onTogglePlay={vi.fn()}
        onPrevious={vi.fn()}
        onNext={vi.fn()}
        onToggleShuffle={vi.fn()}
        onCycleRepeat={vi.fn()}
        onVoiceSearch={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Pausar" })).toBeInTheDocument();
  });
});

describe("DevicePopover", () => {
  it("abre, selecciona dispositivo y cierra", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onClose = vi.fn();
    const anchorRef = createRef<HTMLElement>();

    renderWithProviders(
      <DevicePopover
        id="device-menu"
        open
        devices={MOCK_DEVICES}
        activeDeviceId="device-pc"
        onSelect={onSelect}
        onClose={onClose}
        anchorRef={anchorRef}
      />,
    );

    expect(screen.getByTestId("device-popover")).toBeInTheDocument();
    await user.click(screen.getByRole("menuitemradio", { name: /Echo Dormitorio/i }));
    expect(onSelect).toHaveBeenCalledWith("device-echo");
  });

  it("cierra con Escape", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const anchorRef = createRef<HTMLElement>();

    renderWithProviders(
      <DevicePopover
        id="device-menu"
        open
        devices={MOCK_DEVICES}
        activeDeviceId="device-pc"
        onSelect={vi.fn()}
        onClose={onClose}
        anchorRef={anchorRef}
      />,
    );

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });
});

describe("Dock shortcuts", () => {
  it("muestra Me gusta como acceso fijo", () => {
    renderWithProviders(
      <LikedSongsShortcut
        name="Me gusta"
        trackCount={128}
        selected={false}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getByTestId("liked-songs-shortcut")).toBeInTheDocument();
    expect(screen.getByText("128 canciones")).toBeInTheDocument();
  });

  it("permite seleccionar una playlist del carrusel", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const playlists = MOCK_PLAYLISTS.map(toDockPlaylistShortcut).filter(
      (item): item is Extract<typeof item, { type: "playlist" }> =>
        item.type === "playlist",
    );

    renderWithProviders(
      <PlaylistCarousel playlists={playlists} selectedId={null} onSelect={onSelect} />,
    );

    expect(screen.getByTestId("playlist-carousel")).toBeInTheDocument();
    await user.click(screen.getByTestId("playlist-pl-gym"));
    expect(onSelect).toHaveBeenCalledWith("pl-gym");
  });
});

describe("Voice search", () => {
  it("abre y cierra el diálogo de voz", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();

    renderWithProviders(
      <VoiceSearchDialog
        open
        statusText="Escuchando…"
        recognizedText="Escuchando…"
        onCancel={onCancel}
        onConfirm={vi.fn()}
      />,
    );

    expect(screen.getByTestId("voice-dialog")).toBeInTheDocument();
    await user.click(screen.getByTestId("voice-cancel"));
    expect(onCancel).toHaveBeenCalled();
  });

  it("muestra frase mock reconocida", async () => {
    const provider = createMockVoiceSearchProvider({ delayMs: 10 });
    await expect(provider.startListening()).resolves.toBe("Pon música de Arctic Monkeys");
  });

  it("soporta estado no compatible de voz", async () => {
    const provider = createMockVoiceSearchProvider({ forceUnsupported: true });
    expect(provider.isSupported()).toBe(false);
    await expect(provider.startListening()).rejects.toThrow(/no está disponible/i);
  });

  it("deshabilita el botón de voz cuando no hay soporte", () => {
    renderWithProviders(
      <PlaybackControls
        isPlaying={false}
        shuffle={false}
        repeat="off"
        voiceSupported={false}
        onTogglePlay={vi.fn()}
        onPrevious={vi.fn()}
        onNext={vi.fn()}
        onToggleShuffle={vi.fn()}
        onCycleRepeat={vi.fn()}
        onVoiceSearch={vi.fn()}
      />,
    );

    const voice = screen.getByTestId("voice-search-button");
    expect(voice).toBeDisabled();
    expect(voice).toHaveAccessibleName(/no disponible/i);
  });
});

describe("Slider de volumen", () => {
  it("asocia label y emite cambios", () => {
    const onChange = vi.fn();
    renderWithProviders(
      <Slider id="volume-slider" label="Volumen" value={40} onChange={onChange} />,
    );
    const slider = screen.getByLabelText("Volumen");
    fireEvent.change(slider, { target: { value: "55" } });
    expect(onChange).toHaveBeenCalledWith(55);
  });
});

describe("EmptyState sin reproducción", () => {
  it("explica el estado vacío", () => {
    renderWithProviders(
      <EmptyState
        title="Nada reproduciéndose"
        description="No hay una pista activa en este momento."
        actionLabel="Reintentar"
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText("Nada reproduciéndose")).toBeInTheDocument();
  });
});

describe("OrientationGate", () => {
  it("permite portrait sin bloquear el dock", () => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => ({
        matches: query.includes("portrait"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
        onchange: null,
      }),
    });

    renderWithProviders(
      <OrientationGate>
        <div>Dock</div>
      </OrientationGate>,
    );

    expect(screen.getByText("Dock")).toBeInTheDocument();
    expect(screen.queryByTestId("orientation-gate")).not.toBeInTheDocument();
  });
});

describe("labels accesibles", () => {
  it("expone labels en controles principales", async () => {
    renderWithProviders(
      <PlaybackControls
        isPlaying
        shuffle
        repeat="context"
        voiceSupported
        onTogglePlay={vi.fn()}
        onPrevious={vi.fn()}
        onNext={vi.fn()}
        onToggleShuffle={vi.fn()}
        onCycleRepeat={vi.fn()}
        onVoiceSearch={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Pausar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /aleatorio/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: /Repetir contexto/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Buscar canción por voz/i }),
      ).toBeEnabled();
    });
  });
});
