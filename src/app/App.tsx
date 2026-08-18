import { RouterProvider } from "react-router-dom";

import { router } from "@/app/router";
import { AuthProvider } from "@/auth/AuthProvider";
import { DevicesProvider } from "@/devices/DevicesProvider";
import { PlaybackProvider } from "@/playback/PlaybackProvider";
import { PlayerCommandsProvider } from "@/player/commands/PlayerCommandsProvider";
import { OfflineBanner } from "@/pwa/components/OfflineBanner";
import { PwaProvider } from "@/pwa/PwaProvider";

export function App() {
  return (
    <PwaProvider>
      <AuthProvider>
        <PlaybackProvider>
          <DevicesProvider>
            <PlayerCommandsProvider>
              <OfflineBanner />
              <RouterProvider router={router} />
            </PlayerCommandsProvider>
          </DevicesProvider>
        </PlaybackProvider>
      </AuthProvider>
    </PwaProvider>
  );
}
