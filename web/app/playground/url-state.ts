import type { Yards } from "../api-types";
import { teams } from "../teams";

export const LAST_WEEK = 18;
export const FIRST_SIGNAL_WEEK = 9;

export const positions = [
  { id: "all", label: "All positions" },
  { id: "QB", label: "Quarterbacks" },
  { id: "RB", label: "Running backs" },
  { id: "WR", label: "Wide receivers" },
  { id: "TE", label: "Tight ends" },
];

export type Feature = "similar" | "absence" | "stats" | "matchup" | "signals" | "replay";

export type Choice = {
  feature: Feature;
  player: string;
  season: number;
  week: number;
  position: string;
  team: string;
  without: string;
  /** The yards to show. Empty means the ones the player's position is known for. */
  stat: Yards | "";
};

/** The choices each feature uses, in the order they appear in the URL. */
const fields = {
  similar: ["player", "season", "week"],
  absence: ["player", "season", "week", "without", "stat"],
  stats: ["player", "season", "week", "stat"],
  matchup: ["player", "season", "week", "stat"],
  signals: ["season", "week", "position", "team"],
  replay: ["player", "season", "stat"],
} as const satisfies Record<Feature, readonly (keyof Choice)[]>;

/** Where the playground opens when the URL doesn't name a season or a week. */
export type Start = { season: number; week?: number };

/** `season` is only used if the API can't say which seasons it has. */
export const defaults: Choice = {
  feature: "matchup",
  player: "00-0036963",
  season: 2025,
  week: 10,
  position: "WR",
  team: "all",
  without: "",
  stat: "",
};

export const firstWeek = (feature: Feature) => (feature === "signals" ? FIRST_SIGNAL_WEEK : 1);

/** Moves a week into the range the feature can answer. */
export const clampWeek = (feature: Feature, week: number) =>
  Math.min(LAST_WEEK, Math.max(firstWeek(feature), week));

/** The season and week in a URL, where it names readable ones. */
export function named(params: URLSearchParams) {
  const read = (name: string, pattern: RegExp) => {
    const value = params.get(name) ?? "";
    return pattern.test(value) ? Number(value) : undefined;
  };
  return { season: read("season", /^\d{4}$/), week: read("week", /^\d{1,2}$/) };
}

/** Reads a URL. Anything missing or unreadable falls back to `start`, then to the default. */
export function parse(params: URLSearchParams, start?: Start): Choice {
  const { season = start?.season ?? defaults.season, week } = named(params);
  // The week being played now is only a good place to open in its own season.
  const opening = season === start?.season ? start.week : undefined;
  const wanted = params.get("feature") ?? "";
  const feature = Object.hasOwn(fields, wanted) ? (wanted as Feature) : defaults.feature;
  const position = params.get("position") ?? defaults.position;
  const team = params.get("team") ?? defaults.team;

  const stat = params.get("stat");

  return {
    feature,
    stat: stat === "passing" || stat === "rushing" || stat === "receiving" ? stat : "",
    without: params.get("without") ?? "",
    player: params.get("player") || defaults.player,
    season,
    week: clampWeek(feature, week ?? opening ?? (feature === "signals" ? 13 : defaults.week)),
    position: positions.some(({ id }) => id === position) ? position : defaults.position,
    team: Object.hasOwn(teams, team) ? team : defaults.team,
  };
}

/** Keeps choices the current feature doesn't use, so switching tabs doesn't lose them. */
export const merge = (kept: Choice, url: Choice): Choice => ({
  ...kept,
  feature: url.feature,
  ...Object.fromEntries(fields[url.feature].map((name) => [name, url[name]])),
});

export function toHref(choice: Choice) {
  const query = new URLSearchParams({ feature: choice.feature });
  for (const name of fields[choice.feature]) if (choice[name]) query.set(name, String(choice[name]));
  return `/playground?${query}`;
}

export function toPath({ feature, player, season, week, position, team, without }: Choice) {
  if (feature === "signals") {
    return `/api/v1/signals?season=${season}&week=${week}${position === "all" ? "" : `&position=${position}`}${team === "all" ? "" : `&team=${team}`}`;
  }
  const query = feature === "replay" ? `season=${season}&includeActual=true` : `season=${season}&week=${week}`;
  const endpoint = feature === "similar" ? "similar-matchups" : feature === "absence" ? "teammate-absence" : feature;
  const extra = feature === "absence" && without ? `&without=${encodeURIComponent(without)}` : "";
  return `/api/v1/players/${encodeURIComponent(player)}/${endpoint}?${query}${extra}`;
}
