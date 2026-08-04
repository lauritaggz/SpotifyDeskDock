import { RouterProvider } from "react-router-dom";

import { router } from "@/app/router";
import { AuthProvider } from "@/auth/AuthProvider";
import { DevicesProvider } from "@/devices/DevicesProvider";
import { PlaybackProvider } from "@/playback/PlaybackProvider";
import { PlayerCommandsProvider } from "@/player/commands/PlayerCommandsProvider";

export function App() {
  return (
    <AuthProvider>
      <PlaybackProvider>
        <DevicesProvider>
          <PlayerCommandsProvider>
            <RouterProvider router={router} />
          </PlayerCommandsProvider>
        </DevicesProvider>
      </PlaybackProvider>
    </AuthProvider>
  );
}
