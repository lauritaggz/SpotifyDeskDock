import { OrientationGate } from "@/layouts/DockLayout/OrientationGate";
import { PlayerDock } from "@/player/PlayerDock";

export function HomePage() {
  return (
    <OrientationGate>
      <PlayerDock />
    </OrientationGate>
  );
}
