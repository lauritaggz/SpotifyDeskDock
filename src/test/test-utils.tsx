import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";

import { AuthProvider } from "@/auth/AuthProvider";
import { createMemoryAuthStorage } from "@/auth/authStorage";
import { createAppConfig } from "@/config/env";

interface WrapperProps {
  children: ReactNode;
}

function AllProviders({ children }: WrapperProps) {
  return (
    <AuthProvider
      configOverride={createAppConfig({ dataMode: "mock" })}
      storage={createMemoryAuthStorage()}
    >
      <MemoryRouter>{children}</MemoryRouter>
    </AuthProvider>
  );
}

export function renderWithProviders(
  ui: ReactElement,
  options?: Omit<RenderOptions, "wrapper">,
) {
  return render(ui, { wrapper: AllProviders, ...options });
}

export * from "@testing-library/react";
export { default as userEvent } from "@testing-library/user-event";
