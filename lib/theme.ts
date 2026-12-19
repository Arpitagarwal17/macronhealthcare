import { PREFERENCE_KEY, readChoice } from "./basketStorage";

export const THEME_KEY = "macron-theme";
export type Theme = "dark" | "light";

// Run in the initial head, before first paint. Omitting the attribute keeps
// automatic device appearance, including when browser storage is unavailable.
export const themeScript = `try {
  const store = localStorage.getItem("${PREFERENCE_KEY}") === "remember" ? localStorage : sessionStorage;
  const mode = store.getItem("${THEME_KEY}");
  if (mode === "light" || mode === "dark") document.documentElement.dataset.theme = mode;
} catch {}`;

export function saveTheme(theme: Theme | undefined) {
  try {
    const remember = readChoice() === "remember";
    const store = remember ? localStorage : sessionStorage;
    (remember ? sessionStorage : localStorage).removeItem(THEME_KEY);
    if (theme) store.setItem(THEME_KEY, theme);
    else store.removeItem(THEME_KEY);
  } catch {
    // The control still works for the current page if storage is blocked.
  }
}
