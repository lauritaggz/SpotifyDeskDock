import "@/styles/global.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "@/app/App";
import { ConfigError, loadAppConfig } from "@/config/env";

async function bootstrap() {
  try {
    loadAppConfig();
  } catch (error) {
    const rootElement = document.getElementById("root");
    const message =
      error instanceof ConfigError
        ? error.message
        : "No se pudo cargar la configuración de Desk Dock.";
    if (rootElement) {
      const main = document.createElement("main");
      main.style.cssText =
        "padding:2rem;font-family:system-ui;color:#fff;background:#07090f;min-height:100vh";
      const title = document.createElement("h1");
      title.textContent = "Configuración inválida";
      const copy = document.createElement("p");
      copy.textContent = message;
      main.append(title, copy);
      rootElement.replaceChildren(main);
    }
    return;
  }

  // Service Worker / updates: PwaProvider (vite-plugin-pwa, registerType prompt).

  const rootElement = document.getElementById("root");
  if (!rootElement) {
    throw new Error("No se encontró el elemento #root");
  }

  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void bootstrap();
