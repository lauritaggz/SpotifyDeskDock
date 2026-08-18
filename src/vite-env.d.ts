/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_APP_ENV: string;
  readonly VITE_DATA_MODE: string;
  readonly VITE_SPOTIFY_CLIENT_ID: string;
  readonly VITE_SPOTIFY_REDIRECT_URI: string;
  readonly VITE_SPOTIFY_POST_LOGOUT_PATH: string;
  readonly VITE_ENABLE_MOCKS: string;
  readonly VITE_ENABLE_DEBUG_PANEL: string;
  readonly VITE_MOCK_SCENARIO: string;
  readonly VITE_ENABLE_E2E_OVERRIDES?: string;
  readonly VITE_ENABLE_LIQUID_GLASS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  __deskDockNavigate?: (url: string) => void;
  __deskDockFetch?: typeof fetch;
}
