"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { THEME_KEY, applyTheme, defaultTheme, pageColors, themes, type Theme } from "./theme";
import styles from "./theme-switch.module.css";

const options = { light: { name: "Light", Icon: Sun }, dark: { name: "Dark", Icon: Moon }, system: { name: "System", Icon: Monitor } };

const listeners = new Set<() => void>();
let unsaved: Theme | undefined; // Used when the browser blocks storage

function read(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return unsaved ?? themes.find((theme) => theme === saved) ?? defaultTheme;
  } catch {
    return unsaved ?? defaultTheme;
  }
}

function save(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
    unsaved = undefined;
  } catch {
    unsaved = theme;
  }
  listeners.forEach((listener) => listener());
}

/** The browser sends "storage" when another tab changes the theme. */
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Real radio buttons, so one Tab reaches the group and the arrow keys move inside it. */
export default function ThemeSwitch() {
  const picked = useSyncExternalStore(subscribe, read, () => defaultTheme);

  useEffect(() => {
    applyTheme(read(), pageColors);
    // The coming soon page has no footer and stays dark, so the picked theme leaves with this one.
    return () => applyTheme(null, pageColors);
  }, [picked]);

  return (
    <fieldset className={styles.switch}>
      <legend>Theme</legend>
      {themes.map((theme) => {
        const { name, Icon } = options[theme];
        return (
          <label key={theme}>
            <input type="radio" aria-label={name} name="theme" value={theme} checked={picked === theme} onChange={() => save(theme)} />
            <Icon aria-hidden size={16} strokeWidth={1.75} />
            <span>{name}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
