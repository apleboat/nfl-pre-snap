export const themes = ["light", "dark", "system"] as const;
export type Theme = (typeof themes)[number];

export const THEME_KEY = "presnap:theme";

/** The page color in each theme, for the browser's own bars. These match --page in globals.css. */
export const pageColors = { light: "#fafcf8", dark: "#050905" };

/** What a visitor sees until they pick something. The CSS shows it when the page has no data-theme. */
export const defaultTheme: Theme = "dark";

/**
 * Puts a theme on the page. Dark is the default, so it only removes what another theme added.
 * The layout also runs this as plain text before the first paint, so it can't use anything from outside.
 */
export function applyTheme(theme: string | null, colors: typeof pageColors) {
  const root = document.documentElement;
  document.querySelectorAll("meta[data-picked-theme]").forEach((meta) => meta.remove());
  if (theme !== "light" && theme !== "system") {
    delete root.dataset.theme;
    return;
  }
  root.dataset.theme = theme;
  // The first theme-color that fits wins, so this goes before the dark one from the layout. On System it only counts on a light device.
  const meta = document.createElement("meta");
  meta.name = "theme-color";
  meta.content = colors.light;
  if (theme === "system") meta.media = "(prefers-color-scheme: light)";
  meta.dataset.pickedTheme = "";
  document.head.prepend(meta);
}

/** Storage can be blocked. Then the page stays dark, like the coming soon page always is. */
export const themeScript = `try{if(location.pathname!=="/")(${applyTheme})(localStorage.getItem("${THEME_KEY}"),${JSON.stringify(pageColors)})}catch{}`;
