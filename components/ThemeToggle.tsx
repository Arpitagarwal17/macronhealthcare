"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { PREFERENCE_EVENT, PREFERENCE_KEY, readChoice } from "@/lib/basketStorage";
import { saveTheme, THEME_KEY, type Theme } from "@/lib/theme";

function selectedTheme(): Theme | undefined {
  const choice = document.documentElement.dataset.theme;
  return choice === "dark" || choice === "light" ? choice : undefined;
}

function isDark() {
  const theme = selectedTheme();
  return theme ? theme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export default function ThemeToggle() {
  const [dark, setDark] = useState<boolean>();

  useEffect(() => {
    const device = window.matchMedia("(prefers-color-scheme: dark)");
    const refresh = () => setDark(isDark());
    const migrate = () => saveTheme(selectedTheme());
    const sync = (event: StorageEvent) => {
      if (event.key === null) {
        delete document.documentElement.dataset.theme;
      } else if (event.key === THEME_KEY && readChoice() === "remember") {
        if (event.newValue === "dark" || event.newValue === "light") {
          document.documentElement.dataset.theme = event.newValue;
        } else {
          delete document.documentElement.dataset.theme;
        }
      } else if (event.key === PREFERENCE_KEY && event.newValue === "tab") {
        migrate();
      }
      refresh();
    };
    refresh();
    device.addEventListener("change", refresh);
    window.addEventListener(PREFERENCE_EVENT, migrate);
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", refresh);
    return () => {
      device.removeEventListener("change", refresh);
      window.removeEventListener(PREFERENCE_EVENT, migrate);
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);

  function toggle() {
    const next = isDark() ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setDark(next === "dark");
    saveTheme(next);
  }

  return <>
    {/* React keeps these in the head across page changes. Use the device default before hydration. */}
    {dark === undefined ? <>
      <meta name="theme-color" media="(prefers-color-scheme: light)" content="#063B78" />
      <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#091b30" />
    </> : <meta name="theme-color" content={dark ? "#091b30" : "#063B78"} />}
    <button type="button" className="mc-icon mc-theme" role="switch"
      aria-label="Dark mode" aria-checked={dark ?? false} onClick={toggle}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}>
      <Moon className="mc-moon" size={19} aria-hidden />
      <Sun className="mc-sun" size={20} aria-hidden />
    </button>
  </>;
}
