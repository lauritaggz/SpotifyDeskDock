import { createBrowserRouter } from "react-router-dom";

import { SpotifyCallbackPage } from "@/app/pages/SpotifyCallbackPage";
import { ROUTES } from "@/app/routes";
import { DiagnosticsPage } from "@/pages/DiagnosticsPage";
import { HomePage } from "@/pages/HomePage";
import { SettingsPage } from "@/settings/SettingsPage";

export const router = createBrowserRouter([
  {
    path: ROUTES.home,
    element: <HomePage />,
  },
  {
    path: ROUTES.callback,
    element: <SpotifyCallbackPage />,
  },
  {
    path: ROUTES.diagnostics,
    element: <DiagnosticsPage />,
  },
  {
    path: ROUTES.settings,
    element: <SettingsPage />,
  },
]);
