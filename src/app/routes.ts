export const ROUTES = {
  home: "/",
  callback: "/callback",
  diagnostics: "/diagnostics",
  settings: "/settings",
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];
