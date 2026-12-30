export const themes = ["light", "dark", "system"] as const;
export type Theme = (typeof themes)[number];

export const THEME_KEY = "presnap:theme";

/** The page color in each theme, for the browser's own bars. These match --page in globals.css. */
export const pageColors = { light: "#fafcf8", dark: "#050905" };

/**
 * Puts a theme on the page. System removes what the visitor picked, so the page follows the device again.
 * The layout also runs this as plain text before the first paint, so it can't use anything from outside.
 */
export function applyTheme(theme: string | null, colors: typeof pageColors) {
  const root = document.documentElement;
  document.querySelector("meta[data-picked-theme]")?.remove();
  if (theme !== "light" && theme !== "dark") {
    delete root.dataset.theme;
    return;
  }
  root.dataset.theme = theme;
  // The first theme-color wins, so this goes before the two that follow the device. React takes over any meta tag
  // with the same text as one of its own and then fails when this removes it, so the extra "ff", which means solid, keeps them apart.
  const meta = document.createElement("meta");
  meta.name = "theme-color";
  meta.content = `${colors[theme]}ff`;
  meta.dataset.pickedTheme = "";
  document.head.prepend(meta);
}

/** Storage can be blocked. Then the page follows the device. The coming soon page is always dark. */
export const themeScript = `try{if(location.pathname!=="/")(${applyTheme})(localStorage.getItem("${THEME_KEY}"),${JSON.stringify(pageColors)})}catch{}`;
