"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import type {
  Absence,
  Similar,
  Matchup,
  Metric,
  PlayerLog,
  SeasonReplay,
  Signal,
  SignalPage,
  SignalPlayer,
  Stats,
  Yards,
} from "../api-types";
import {
  DivingReceiver,
  HighReceiver,
  LoadedQuarterback,
  ReleaseQuarterback,
  SwatDefender,
  PressDefender,
  StrideReceiver,
} from "../illustrations";
import { toPath, type Choice } from "./url-state";
import TeamHelmet from "../team-helmet";
import { replayBars, replayKey } from "../replay-bars";
import { city, jerseysClash, kit, teams, daylight } from "../teams";
import WeekBars, { Key, type KeyItem, type WeekBar } from "../week-bars";
import styles from "./playground.module.css";
import LoadingPanel, { LoadingLine } from "./loading-panel";
import { useRequest } from "./use-request";

const count = (number: number, noun: string) => `${number} ${noun}${number === 1 ? "" : "s"}`;
const sentence = (text: string) => text[0].toUpperCase() + text.slice(1);
const list = (weeks: number[]) => `${weeks.length === 1 ? "Week" : "Weeks"} ${weeks.join(", ")}`;

/** The yards a position is known for. Null for defenders, linemen and kickers. */
function yardsFor(position: string): Yards | null {
  if (position === "QB") return "passing";
  if (["RB", "HB", "FB"].includes(position)) return "rushing";
  return ["WR", "TE"].includes(position) ? "receiving" : null;
}

const positionNames: Record<string, string> = {
  QB: "quarterback",
  RB: "running back",
  HB: "running back",
  FB: "fullback",
  WR: "wide receiver",
  TE: "tight end",
};

const noYards =
  "This page charts yards for quarterbacks, running backs, receivers and tight ends. Everything else about this player is in the JSON.";

/** Every week before the cutoff, with a gap where there was no game. */
function weekly(
  games: { week: number; yards: number | null; opponent?: string }[],
  before: number,
  missing: "bye" | "none",
): WeekBar[] {
  return Array.from({ length: before - 1 }, (_, index) => {
    const game = games.find(({ week }) => week === index + 1);
    return { week: index + 1, value: game?.yards ?? null, opponent: game?.opponent, missing: game ? undefined : missing };
  });
}

const playerBars = ({ games }: PlayerLog, kind: Yards, before: number) =>
  weekly(
    games.map((game) => ({ week: game.week, opponent: game.opponent, yards: game[`${kind}Yards`] })),
    before,
    "none",
  );

function Big({ value, label, main }: { value: string | number | null; label: string; main?: boolean }) {
  return (
    <div className={styles.big} data-main={main || undefined}>
      <dt>{label}</dt>
      <dd>{typeof value === "number" ? value.toFixed(1) : (value ?? "n/a")}</dd>
    </div>
  );
}

const lastName = (name: string) => name.split(" ").slice(1).join(" ") || name;

/** Both themes' colors. The CSS picks one, so changing the theme needs no new render. */
const sideStyle = (code: string) => {
  const team = teams[code];
  const day = team && daylight(team);
  return {
    "--side-dark": team?.side, "--side-light": day?.side, "--fill-dark": team?.chart, "--fill-light": day?.chart,
  } as CSSProperties;
};

const metrics: Record<Metric, { name: string; share?: boolean }> = {
  targets: { name: "targets" },
  targetShare: { name: "target share", share: true },
  offenseSnapShare: { name: "offensive snap share", share: true },
  carries: { name: "carries" },
  attempts: { name: "pass attempts" },
};

const amount = (metric: Metric, value: number) =>
  metrics[metric].share ? `${(value * 100).toFixed(1)}%` : value.toFixed(1);

function change({ metric, direction, recentAverage, earlierAverage }: Signal) {
  const ratio = earlierAverage > 0 ? recentAverage / earlierAverage : 1;
  const verb =
    direction === "up"
      ? ratio > 3
        ? "more than tripled"
        : ratio > 2
          ? "more than doubled"
          : "went up"
      : ratio < 0.5
        ? "fell by more than half"
        : "went down";
  return `${metrics[metric].name} ${verb}`;
}

const Shift = ({ signal }: { signal: Signal }) => (
  <span className={styles.shift}>
    {amount(signal.metric, signal.earlierAverage)} to{" "}
    <b data-direction={signal.direction}>{amount(signal.metric, signal.recentAverage)}</b>
  </span>
);

export function playerInfo(choice: Choice, data: unknown, stats?: Stats) {
  if (choice.feature === "signals") return;
  const response = choice.feature === "replay" ? (data as SeasonReplay).weeks.at(-1) : (data as Matchup);
  if (!response) return;
  const log = stats ?? response.player ?? (data as Stats);
  return {
    playerId: choice.player,
    name: response.playerName,
    team: response.team?.code ?? log.games?.at(-1)?.team,
    position: log.position ?? (data as Similar).similarMatchups?.position,
  };
}

function Band({
  team = "",
  Player = HighReceiver,
  children,
}: {
  team?: string;
  Player?: typeof HighReceiver;
  children: ReactNode;
}) {
  return (
    <div className={styles.band} style={sideStyle(team)}>
      <dl>{children}</dl>
      <div aria-hidden className={styles.player}>
        <Player {...kit(team)} />
      </div>
    </div>
  );
}

function Chart({
  title,
  team = "",
  average,
  bars,
  items,
  unit,
  season,
}: {
  title: string;
  team?: string;
  average?: number | null;
  bars: WeekBar[];
  items?: KeyItem[];
  unit?: string;
  season?: boolean;
}) {
  return (
    <div className={styles.chart} data-season={season} style={sideStyle(team)}>
      <header>
        <h3>{title} by week</h3>
        {average != null && <Key items={[[`Avg ${average.toFixed(1)}`, "average"]]} />}
        {items && <Key items={items} />}
      </header>
      <WeekBars bars={bars} average={average} unit={unit} season={season} />
    </div>
  );
}

type View = { title: string; sample: string; warn?: boolean; visual?: ReactNode };
function statsView(log: Stats): View {
  const { games, sampleSize, position, trends, playerName, cutoffWeek } = log;
  const sample = `${count(sampleSize, "game")}, Weeks 1 to ${cutoffWeek - 1}`;
  const kind = yardsFor(position);
  if (!sampleSize || !kind)
    return { title: sampleSize ? playerName : "No games yet", sample: kind ? sample : noYards, warn: true };
  const team = games.at(-1)?.team;
  const season = trends.season;
  const average = season[kind].yardsPerGame;
  const [volume, label] =
    kind === "passing"
      ? [season.passing.completions, "completions"]
      : kind === "rushing"
        ? [season.rushing.carries, "carries"]
        : [season.receiving.receptions, "catches"];
  return {
    title:
      average == null ? "No average yet" : `${lastName(playerName)} averages ${average.toFixed(1)} ${kind} yards`,
    sample,
    warn: sampleSize < 4,
    visual: (
      <>
        <Band team={team} Player={kind === "passing" ? LoadedQuarterback : HighReceiver}>
          <Big main value={average} label={`${kind} yards per game`} />
          <Big value={sampleSize >= 3 ? trends.last3[kind].yardsPerGame : null} label="last 3 games" />
          <Big value={sampleSize >= 5 ? trends.last5[kind].yardsPerGame : null} label="last 5 games" />
          <Big value={String(volume)} label={label} />
          <Big value={String(season[kind].touchdowns)} label="touchdowns" />
        </Band>
        <Chart
          title={`${sentence(kind)} yards`}
          team={team}
          average={average}
          bars={playerBars(log, kind, cutoffWeek)}
        />
        {sampleSize < 4 && <p className={styles.note}>{log.warnings.join(" ")}</p>}
      </>
    ),
  };
}

function matchupView({ player, defense, opponent, team, week, message }: Matchup): View {
  const own = team?.code ?? "";
  const other = opponent?.team ?? "";
  const kind = yardsFor(player.position);
  const sample = count(player.sampleSize, "player game");
  if (!defense || !kind) return { title: message || player.playerName, sample: kind ? sample : noYards };
  const allowed = kind === "rushing" ? "rushing" : "passing";
  const average = player.trends.season[kind].yardsPerGame;
  const theirs = defense[`${allowed}YardsAllowed`].perGame;
  const Player = kind === "passing" ? LoadedQuarterback : StrideReceiver;
  return {
    title: `${lastName(player.playerName)} vs. ${city(other)}`,
    sample: `${sample}, ${count(defense.sampleSize, "defense game")}`,
    warn: Math.min(player.sampleSize, defense.sampleSize) < 4,
    visual: (
      <>
        <div className={styles.pair}>
          <div style={sideStyle(own)}>
            <strong>{player.playerName}</strong>
            <dl>
              <Big main value={average} label={`${kind} yards per game`} />
            </dl>
            <div aria-hidden className={styles.player}>
              <Player {...kit(own)} />
            </div>
          </div>
          <div data-defense style={sideStyle(other)}>
            <strong>{city(other)} defense</strong>
            <dl>
              <Big main value={theirs} label={`${allowed} yards allowed per game`} />
            </dl>
            <div aria-hidden className={styles.player}>
              <PressDefender {...kit(other, jerseysClash(own, other))} />
            </div>
          </div>
        </div>
        <div className={styles.halves}>
          <Chart
            title={`${sentence(kind)} yards`}
            team={own}
            average={average}
            bars={playerBars(player, kind, week)}
          />
          <Chart
            title={`${sentence(allowed)} yards allowed`}
            team={other}
            average={theirs}
            bars={weekly(
              defense.games.map((g) => ({ week: g.week, yards: g[`${allowed}YardsAllowed`] })),
              week,
              defense.warnings.length ? "none" : "bye",
            )}
          />
        </div>
      </>
    ),
  };
}

const labels: Record<string, string> = {
  receivingYards: "Receiving yards",
  rushingYards: "Rushing yards",
  passingYards: "Passing yards",
  targets: "Targets",
  receptions: "Catches",
  carries: "Carries",
  attempts: "Pass attempts",
  completions: "Completions",
  targetShare: "Target share",
  offenseSnapShare: "Snap share",
  rushingShare: "Rushing share",
  carryShare: "Carry share",
};
const decimal = (n?: number | null) => (n == null ? "n/a" : n.toFixed(1));
const diff = (n?: number | null) => (n == null ? "n/a" : (n > 0 ? "+" : "") + decimal(n));
const share = (key: string) => key.endsWith("Share");

function similarView(data: Similar, selected: string, select: (key: string) => void): View {
  const group = data.similarMatchups;
  if (!group)
    return {
      title: data.message || "No similar matchups qualified",
      sample: data.warnings.join(" "),
      warn: true,
      visual: (
        <Band team={data.team?.code}>
          <Big main value={null} label="No similar matchups qualified" />
        </Band>
      ),
    };
  const { games, summary, defense, position, playerCount, gameCount, limits } = group;
  const tabs =
    position === "QB"
      ? ["passingYards", "attempts", "completions"]
      : ["receivingYards", "targets", "receptions", ...(position === "RB" ? ["carries", "rushingYards"] : [])];
  const key = tabs.includes(selected) ? selected : tabs[0];
  const avg = summary[key];
  const rows = games.map((g) => ({ ...g, stat: g.stats[key] }));
  const max = Math.max(1, ...rows.flatMap(({ stat }) => [stat.value ?? 0, stat.prior.value ?? 0]));
  const compared = rows.filter(({ stat }) => stat.difference != null);
  const below = compared.filter(({ stat }) => stat.difference != null && stat.difference < 0).length;
  const role = position === "WR" ? "receiver" : (positionNames[position] ?? "player");
  const limitsText = Object.entries(limits).map(
    ([k, v]) => `${share(k) ? Math.round(v * 100) + " points of" : v} ${(labels[k] ?? k).toLowerCase()}`,
  );
  const warnings = [...new Set([...group.warnings, ...data.warnings])];
  const unit = key.endsWith("Yards") ? "yards" : labels[key].toLowerCase();
  return {
    title: !gameCount
      ? "No similar matchups qualified"
      : !compared.length
        ? "No complete comparisons"
        : `${below} of ${compared.length} similar ${playerCount === gameCount ? role + (compared.length === 1 ? "" : "s") : "games"} fell short against ${city(defense)}`,
    sample: `${count(playerCount, "comparable player")}, ${playerCount === gameCount && gameCount ? "1 game each" : count(gameCount, "game")}`,
    warn: playerCount < 4,
    visual: (
      <>
        <Band team={defense} Player={SwatDefender}>
          <Big main value={avg?.gameAverage ?? null} label={`${unit} per game vs. ${city(defense)}`} />
          <Big value={avg?.priorAverage ?? null} label="average entering the game" />
        </Band>
        <div className={styles.peers}>
          <div>
            <div className={styles.metrics}>
              {tabs.map((k) => (
                <button key={k} aria-pressed={key === k} onClick={() => select(k)}>
                  {labels[k]}
                </button>
              ))}
            </div>
            <small>vs. {defense}</small>
            <small><i />Avg</small>
            <small>Diff</small>
          </div>
          {rows.map(({ playerId, playerName, team, week, stat }) => (
            <div key={playerId + week}>
              <span>
                <TeamHelmet code={team} />
                {playerName}
                <small>
                  {team}, Week {week}
                </small>
              </span>
              <div className={styles.track}>
                {stat.prior.value != null && (
                  <i style={{ width: `${(Math.max(0, stat.prior.value) / max) * 100}%` }} />
                )}
                {stat.value != null && (
                  <b
                    data-up={(stat.difference ?? 0) > 0}
                    style={{ width: `${(Math.max(0, stat.value) / max) * 100}%` }}
                  />
                )}
              </div>
              <code>{stat.value ?? "n/a"}</code>
              <code>{decimal(stat.prior.value)}</code>
              <code data-up={(stat.difference ?? 0) > 0}>{diff(stat.difference)}</code>
            </div>
          ))}
        </div>
        <p className={styles.note}>
          {limitsText.length > 0 && `Matched within ${new Intl.ListFormat("en").format(limitsText)}. `}
          {warnings.join(" ")}
        </p>
      </>
    ),
  };
}

function absenceView(report: Absence, stats?: Stats): View {
  const split = report.teammateAbsence;
  if (!split) return { title: "No teammates available", sample: "Small sample", warn: true };
  const { played, didNotPlay: out, unknownWeeks, difference, teammate } = split;
  const name = lastName(teammate.playerName);
  const kind =
    yardsFor(stats?.position ?? "") ??
    ("passingYards" in difference ? "passing" : "rushingYards" in difference ? "rushing" : "receiving");
  const key = `${kind}Yards`;
  const delta = difference[key];
  const team = stats?.games.at(-1)?.team ?? "";
  const confirmed = out.gameCount > 0;
  const excluded = unknownWeeks.length ? `${count(unknownWeeks.length, "unconfirmed game")} excluded` : "";
  const bars =
    stats &&
    playerBars(stats, kind, report.cutoffWeek).map((bar): WeekBar =>
      unknownWeeks.includes(bar.week)
        ? { ...bar, tone: "muted", note: `${name} unconfirmed` }
        : out.weeks.includes(bar.week)
          ? { ...bar, tone: "absent", note: `${name} out` }
          : bar,
    );
  return {
    title: !confirmed
      ? `No confirmed games without ${name}`
      : delta == null
        ? `With and without ${name}`
        : `${lastName(report.playerName)} had ${decimal(Math.abs(delta))} ${delta < 0 ? "fewer" : "more"} yards without ${name}`,
    sample: `Small sample: ${count(out.gameCount, "game")} without ${name}${excluded ? ", " + excluded : ""}`,
    warn: true,
    visual: (
      <>
        <div className={styles.pair}>
          {[played, out].map((group, i) => (
            <div key={i} style={sideStyle(team)} data-split>
              <strong>
                {i ? "Without" : "With"} {name}
              </strong>
              <dl>
                <Big
                  main
                  value={group.gameCount ? group.averages[key] : null}
                  label={
                    group.gameCount ? `yards per game, ${count(group.gameCount, "game")}` : "0 confirmed games"
                  }
                />
              </dl>
              <div className={styles.player} aria-hidden>
                <ReleaseQuarterback {...kit(team)} />
                <StrideReceiver {...kit(team)} />
              </div>
            </div>
          ))}
        </div>
        <div className={styles.halves} data-confirmed={confirmed}>
          {bars ? (
            <Chart
              title={`${sentence(kind)} yards`}
              team={team}
              bars={bars}
              items={[
                [`${name} in`],
                ...(confirmed ? [[`${name} out`, "absent"] as KeyItem] : []),
                ...(unknownWeeks.length ? [["Unconfirmed", "muted"] as KeyItem] : []),
              ]}
            />
          ) : (
            <p className={styles.block}>Couldn’t load weekly stats.</p>
          )}
          {confirmed && (
            <div className={styles.splitTable}>
              <div>
                Per game<small>With</small>
                <small>Without</small>
                <small>Change</small>
              </div>
              {Object.entries(difference).map(([k, change]) => {
                const format = (v: number | null) =>
                  v == null ? "n/a" : share(k) ? decimal(v * 100) + "%" : decimal(v);
                return (
                  <div key={k}>
                    {labels[k] ?? k}
                    <code>{format(played.averages[k])}</code>
                    <code>{format(out.averages[k])}</code>
                    <code>{change != null && share(k) ? diff(change * 100) + " pp" : diff(change)}</code>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {!confirmed && (
          <p className={styles.note}>
            An absence is confirmed when the snap report shows zero snaps. Missing reports stay unconfirmed.
          </p>
        )}
      </>
    ),
  };
}

function SignalChart({ player, season, week }: { player: SignalPlayer; season: number; week: number }) {
  const log = useRequest(`/api/v1/players/${player.playerId}/stats?season=${season}&week=${week}`);
  const { metric, recentWeeks, earlierWeeks, recentValues } = player.signals[0];
  const { name, share } = metrics[metric];
  if ("running" in log)
    return (
      <p className={styles.block} role="status">
        Loading weekly stats…
      </p>
    );
  const games = "data" in log ? (log.data as Stats).games : [];
  const known = new Map(games.map((game) => [game.week, game[metric]]));
  recentWeeks.forEach((w, i) => known.set(w, recentValues[i]));
  const bars = [...earlierWeeks, ...recentWeeks]
    .sort((a, b) => a - b)
    .map((week): WeekBar => {
      const value = known.get(week) ?? null;
      return {
        week,
        value: value != null && share ? Math.round(value * 100) : value,
        tone: recentWeeks.includes(week) ? undefined : "muted",
      };
    });
  return (
    <>
      <Chart
        team={player.team}
        title={sentence(name) + (share ? " (%)" : "")}
        bars={bars}
        unit={`${share ? "%" : ""} ${name}`}
        items={[[`Last ${recentWeeks.length}`], [`Previous ${earlierWeeks.length}`, "muted"]]}
      />
      {"error" in log && <p className={styles.note}>Couldn’t load earlier games.</p>}
    </>
  );
}

function signalsView(page: SignalPage, index: number, choice: Choice): View {
  const player = page.items[index];
  if (!player) return { title: "No signals for this search", sample: "Try another week, position or team." };
  const signal = player.signals[0];
  if (!signal)
    return { title: player.playerName, sample: "His own role held steady. See connections in the response." };
  const { metric, recentWeeks, earlierWeeks } = signal;
  const { name, share } = metrics[metric];
  return {
    title: `${player.playerName}’s ${change(signal)}`,
    sample: `Last ${recentWeeks.length} games vs. previous ${earlierWeeks.length}`,
    visual: (
      <>
        <Band team={player.team} Player={player.position === "QB" ? LoadedQuarterback : StrideReceiver}>
          <Big
            main
            value={amount(metric, signal.recentAverage)}
            label={`${name}${share ? "" : " per game"}, last ${recentWeeks.length}`}
          />
          <Big value={amount(metric, signal.earlierAverage)} label={`previous ${earlierWeeks.length}`} />
        </Band>
        <div className={styles.halves}>
          <SignalChart key={player.playerId} player={player} season={choice.season} week={choice.week} />
          <div className={styles.mates}>
            <h3>Teammates</h3>
            {player.teammates.map(({ player: mate, change }) => (
              <div key={mate.playerId}>
                <span>
                  {mate.playerName}
                  <small>
                    {mate.position}, {metrics[change.metric].name}
                  </small>
                </span>
                <Shift signal={change} />
              </div>
            ))}
            {!player.teammates.length && <p>No big changes for his teammates.</p>}
            {!player.absences.length ? (
              <p>No confirmed absences in the last {recentWeeks.length} games.</p>
            ) : (
              player.absences.map(({ player: mate, recentWeeks }) => (
                <p key={mate.playerId}>
                  {mate.playerName} had zero snaps in {list(recentWeeks)}.
                </p>
              ))
            )}
          </div>
        </div>
      </>
    ),
  };
}

function replayView({ weeks }: SeasonReplay): View {
  const latest = weeks.at(-1);
  const kind = latest && yardsFor(latest.player.position);
  if (!latest || !kind) return { title: "No games to replay", sample: latest ? noYards : "Try another season." };
  const bars = replayBars(weeks, kind);
  const compared = bars.filter(({ value, average }) => value !== null && average !== null);
  const beat = compared.filter(({ tone }) => !tone).length;
  const first = bars.find(({ value, average }) => value !== null && average === null);
  return {
    title: compared.length
      ? `${lastName(latest.playerName)} topped his average in ${beat} of ${count(compared.length, "game")}`
      : "No games to compare",
    sample: "Yards vs. average entering each week",
    warn: compared.length < 4,
    visual: (
      <>
        <Band team={latest.team?.code} Player={DivingReceiver}>
          <Big main value={String(beat)} label="above average" />
          <Big value={String(compared.length - beat)} label="below average" />
        </Band>
        <Chart
          season
          title={`${sentence(kind)} yards`}
          team={latest.team?.code}
          bars={bars}
          items={replayKey}
        />
        {first && <p className={styles.note}>Week {first.week} has no average yet.</p>}
      </>
    ),
  };
}

export function Result({
  endpoint,
  loading,
  choice,
  data,
  stats,
  toggle,
  code,
  children,
}: {
  choice: Choice;
  data: unknown;
  stats?: Stats;
  endpoint: string;
  loading?: string;
  toggle: ReactNode;
  code: boolean;
  children: ReactNode;
}) {
  const [metric, setMetric] = useState("");
  const [signal, setSignal] = useState({ path: "", index: 0 });
  const path = toPath(choice);
  const index = signal.path === path ? signal.index : 0;
  const length = data !== undefined && choice.feature === "signals" ? (data as SignalPage).items.length : 0;
  function view(): View {
    if (data === undefined) return { title: endpoint, sample: "" };
    if (choice.week === 1 && choice.feature !== "replay")
      return {
        title: "No games yet",
        sample: choice.feature === "absence" ? "Small sample: no games before Week 1." : "No games before Week 1.",
        warn: true,
      };
    switch (choice.feature) {
      case "stats":
        return statsView(data as Stats);
      case "matchup":
        return matchupView(data as Matchup);
      case "similar":
        return similarView(data as Similar, metric, setMetric);
      case "absence":
        return absenceView(data as Absence, stats);
      case "signals":
        return signalsView(data as SignalPage, index, choice);
      case "replay":
        return replayView(data as SeasonReplay);
    }
  }
  const { title, sample, warn, visual } = view();
  const refreshing = !!loading && data !== undefined;
  return (
    <>
      <header className={styles.head}>
        {refreshing && <LoadingLine />}
        <div aria-live={loading ? "off" : "polite"}>
          <h2 inert={refreshing}>{title}</h2>
          <p data-warn={!loading && warn} aria-hidden={!!loading}>
            {!loading && warn && <TriangleAlert size={14} />}
            {loading ?? sample}
          </p>
        </div>
        <div>
          {length > 0 && !code && (
            <div className={styles.pager} inert={refreshing}>
              <button
                aria-label="Previous player"
                disabled={!index}
                onClick={() => setSignal({ path, index: index - 1 })}
              >
                <ChevronLeft size={16} />
              </button>
              {index + 1} of {length}
              <button
                aria-label="Next player"
                disabled={index + 1 >= length}
                onClick={() => setSignal({ path, index: index + 1 })}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
          {toggle}
        </div>
      </header>
      {code ? children : data === undefined ? (
        <LoadingPanel choice={choice} />
      ) : (
        <div key={path} className={styles.visual} inert={refreshing}>{visual}</div>
      )}
    </>
  );
}
