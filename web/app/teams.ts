type Team = {
  name: string;
  /** For narrow spaces, when the full name doesn't fit. */
  short?: string;
  jersey: string;
  gloves: string;
  /** Background of the team's half of the field. */
  side: string;
  /** Big numbers and bars. */
  chart: string;
};

const team = (name: string, jersey: string, gloves: string, side: string, chart: string, short?: string): Team =>
  ({ name, short, jersey, gloves, side, chart });

/** Keyed by the engine's team codes. It already turns old codes such as OAK into the current one. */
export const teams: Record<string, Team> = {
  ARI: team("Arizona", "#ae2a4d", "#ffc23a", "#310e18", "#e0688a"),
  ATL: team("Atlanta", "#c4203c", "#bcc4c8", "#1f1f23", "#f25c74"),
  BAL: team("Baltimore", "#4b36b8", "#d6ae3a", "#191236", "#9180f0"),
  BUF: team("Buffalo", "#1f56be", "#e8304f", "#0b1e4a", "#5b8cf0"),
  CAR: team("Carolina", "#0a8fd6", "#cdd1d0", "#111a22", "#1c9fe6"),
  CHI: team("Chicago", "#24407a", "#ff6a2b", "#642709", "#ff6a2b"),
  CIN: team("Cincinnati", "#fb4f14", "#ffffff", "#1b1a1d", "#ff6a33"),
  CLE: team("Cleveland", "#ff5a1f", "#d9a273", "#3d230f", "#ff7a45"),
  DAL: team("Dallas", "#1f4e9c", "#d0d7db", "#46525b", "#7fa6e8"),
  DEN: team("Denver", "#fb4f14", "#7fa0d4", "#0c2547", "#ff6a33"),
  DET: team("Detroit", "#0a86cc", "#c6cdd1", "#12364d", "#2a9fe3"),
  GB: team("Green Bay", "#2f6b52", "#ffb612", "#64500e", "#4da37a"),
  HOU: team("Houston", "#1d4468", "#e0314f", "#5c0f1f", "#f0566e"),
  IND: team("Indianapolis", "#1558ae", "#ffffff", "#33465c", "#5a9bee"),
  JAX: team("Jacksonville", "#0b8798", "#e0ae36", "#15191b", "#22a9bc"),
  KC: team("Kansas City", "#e31837", "#ffb612", "#4a0b17", "#ff4d63"),
  LA: team("Los Angeles Rams", "#1a4fc4", "#ffd100", "#0b2050", "#5c8bff", "LA Rams"),
  LAC: team("Los Angeles Chargers", "#1e96e0", "#ffc20e", "#0b2c54", "#2fa6f0", "LA Chargers"),
  LV: team("Las Vegas", "#26282b", "#c3cacd", "#5c656a", "#c3cacd"),
  MIA: team("Miami", "#0a9ba5", "#ff8a2b", "#063a40", "#1fb3bd"),
  MIN: team("Minnesota", "#6a37b0", "#ffc62f", "#261343", "#a97beb"),
  NE: team("New England", "#25508f", "#e0314f", "#421019", "#f0566e"),
  NO: team("New Orleans", "#242426", "#e3cd9f", "#766640", "#e3cd9f"),
  NYG: team("New York Giants", "#2348b0", "#e8304a", "#430e1a", "#6c8ff5", "NY Giants"),
  NYJ: team("New York Jets", "#15805a", "#ffffff", "#0a2c20", "#35ae80", "NY Jets"),
  PHI: team("Philadelphia", "#0b747d", "#bcc4c8", "#11292c", "#2fa3ad"),
  PIT: team("Pittsburgh", "#2b2b2e", "#ffb612", "#806010", "#ffb612"),
  SEA: team("Seattle", "#1d4376", "#7bd63a", "#1f4c1d", "#7bd63a"),
  SF: team("San Francisco", "#c41616", "#d8b878", "#443218", "#f06050"),
  TB: team("Tampa Bay", "#cc2436", "#ff8a1f", "#403833", "#ff6b5e"),
  TEN: team("Tennessee", "#4b9fe0", "#e8303f", "#0d2442", "#4b9fe0"),
  WAS: team("Washington", "#96242a", "#ffb612", "#54400c", "#ffb612"),
};

/** Falls back to the code, so an unknown team still shows something. */
export const city = (code: string) => teams[code]?.short ?? teams[code]?.name ?? code;

const channels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

const darker = (hex: string, amount: number) =>
  `#${channels(hex).map((value) => Math.round(value * (1 - amount)).toString(16).padStart(2, "0")).join("")}`;

/** OKLab is a color space where distance matches how different two colors look. */
function oklab(hex: string) {
  const [r, g, b] = channels(hex).map((value) => {
    const share = value / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** True when two teams' jerseys are too close to tell apart. */
export function jerseysClash(one: string, other: string) {
  if (!teams[one] || !teams[other]) return false;
  const [a, b] = [oklab(teams[one].jersey), oklab(teams[other].jersey)];
  return Math.hypot(...a.map((value, index) => value - b[index])) * 100 < 12;
}

/** Sprite colors for a team. An unknown team gets undefined, which keeps the sprite's own colors. */
export function kit(code: string, white = false) {
  const colors = teams[code];
  if (!colors) return undefined;
  const { jersey, gloves } = colors;
  return white
    ? { jersey: "#eef2f0", trim: "#b4c0c6", deep: "#71808a", highlight: jersey, pants: jersey }
    : { jersey, trim: darker(jersey, 0.32), deep: darker(jersey, 0.6), highlight: gloves };
}
