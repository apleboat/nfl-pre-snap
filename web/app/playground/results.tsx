"use client";

import { Fragment, useId, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import type {
  Absence,
  Game,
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
import { city, jerseysClash, kit, outColors, teams, daylight } from "../teams";
import WeekBars, { Key, type KeyItem, type WeekBar } from "../week-bars";
import styles from "./playground.module.css";
import { lastName } from "./player-picker";
import Tabs from "./tabs";
import { useRequest } from "./use-request";

const count = (number: number, noun: string) => `${number} ${noun}${number === 1 ? "" : "s"}`;
const sentence = (text: string) => text[0].toUpperCase() + text.slice(1);
const list = (weeks: number[]) => `${weeks.length === 1 ? "Week" : "Weeks"} ${weeks.join(", ")}`;

/** Every kind of yards, with the stat that counts the tries. */
const tries = { rushing: "carries", receiving: "targets", passing: "attempts" } as const;
const allYards = Object.keys(tries) as Yards[];

/**
 * The yards this player has in these games: first the ones the position is known for, then the most used.
 * With none, a skill player keeps those and anyone else gets an empty list.
 */
function yardsFor(position: string, games: Partial<Game>[]): Yards[] {
  const main = mainYards[position];
  const total = (kind: Yards) => games.reduce((sum, game) => sum + (game[tries[kind]] ?? 0), 0);
  const found = allYards
    .filter((kind) => games.some((game) => game[tries[kind]] || game[`${kind}Yards`]))
    .sort((a, b) => Number(b === main) - Number(a === main) || total(b) - total(a));
  return found.length || !main ? found : [main];
}

const mainYards: Record<string, Yards | undefined> = {
  QB: "passing", RB: "rushing", HB: "rushing", FB: "rushing", WR: "receiving", TE: "receiving",
};

/** The chosen yards, or the first ones if this player doesn't have those. */
const pickYards = (kinds: Yards[], stat: Choice["stat"]): Yards | undefined => kinds.find((kind) => kind === stat) ?? kinds[0];

const positionNames: Record<string, string> = {
  QB: "quarterback",
  RB: "running back",
  HB: "running back",
  FB: "fullback",
  WR: "wide receiver",
  TE: "tight end",
};

const noYards =
  "No passing, rushing or receiving yards in these games. Everything else about this player is in the JSON.";

/** Every week before the cutoff, with a gap where there was no game. */
function weekly(
  games: { week: number; yards: number | null; opponent?: string }[],
  before: number,
  missingWord: (week: number) => WeekBar["missing"],
): WeekBar[] {
  return Array.from({ length: before - 1 }, (_, index) => {
    const game = games.find(({ week }) => week === index + 1);
    return { week: index + 1, value: game?.yards ?? null, opponent: game?.opponent, missing: game ? undefined : missingWord(index + 1) };
  });
}

const playerBars = ({ games, byeWeeks }: PlayerLog, kind: Yards, before: number) =>
  weekly(
    games.map((game) => ({ week: game.week, opponent: game.opponent, yards: game[`${kind}Yards`] })),
    before,
    (week) => (byeWeeks?.includes(week) ? "bye" : "none"),
  );

function Big({ value, label, main }: { value: string | number | null; label: string; main?: boolean }) {
  return (
    <div className={styles.big} data-main={main || undefined}>
      <dt>{label}</dt>
      <dd>{typeof value === "number" ? value.toFixed(1) : (value ?? "n/a")}</dd>
    </div>
  );
}

/** Both themes' colors. The CSS picks one, so changing the theme needs no new render. */
const sideStyle = (code: string) => {
  const team = teams[code];
  const day = team && daylight(team);
  const out = team && outColors(team.chart, day!.chart);
  return {
    "--side-dark": team?.side, "--side-light": day?.side, "--fill-dark": team?.chart, "--fill-light": day?.chart, "--out-dark": out?.dark, "--out-light": out?.light,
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
    {amount(signal.metric, signal.earlierAverage)}<i> to </i>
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

const averageKey = (average?: number | null): KeyItem[] | undefined =>
  average == null ? undefined : [[`Avg ${average.toFixed(1)}`, "average"]];

/** On phones the name is in the row above, and so is the key unless `ownKey` is set, for a key too long to fit beside tabs. */
function Chart({
  title,
  team = "",
  average,
  bars,
  items,
  unit,
  season,
  phone,
  ownKey = !phone,
}: {
  title: string;
  team?: string;
  average?: number | null;
  bars: WeekBar[];
  items?: KeyItem[];
  unit?: string;
  season?: boolean;
  phone: boolean;
  ownKey?: boolean;
}) {
  return (
    <div className={styles.chart} data-season={season} style={sideStyle(team)}>
      {phone ? ownKey && items && <Key items={items} /> : (
        <header>
          <h3>{title} by week</h3>
          {items && <Key items={items} />}
        </header>
      )}
      <WeekBars bars={bars} average={average} unit={unit} season={season} card={phone} />
    </div>
  );
}

/** One part of a result. Desktop shows them side by side and phones show one, with its name and key in a row above. */
type Part = { name: string; body: ReactNode; items?: KeyItem[] };
type View = {
  title: string;
  sample: string;
  warn?: boolean;
  /** The colored band with the main numbers. */
  numbers?: ReactNode;
  parts?: Part[];
  /** The yards to switch between. They change the numbers and the first part. */
  yards?: { kinds: Yards[]; value: Yards };
  /** Tabs that change what a single part shows. */
  tabs?: { names: string[]; value: number; select: (index: number) => void };
  team?: string;
  note?: ReactNode;
};

function statsView(log: Stats, stat: Choice["stat"], phone: boolean): View {
  const { games, sampleSize, position, trends, playerName, cutoffWeek } = log;
  const sample = `${count(sampleSize, "game")}, Weeks 1 to ${cutoffWeek - 1}`;
  const kinds = yardsFor(position, games);
  const kind = pickYards(kinds, stat);
  if (phone && !sampleSize)
    return { title: "No games yet", sample: `None in Weeks 1 to ${cutoffWeek - 1}. Try another week.`, warn: true };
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
    title: phone
      ? playerName
      : average == null ? "No average yet" : `${lastName(playerName)} averages ${average.toFixed(1)} ${kind} yards`,
    sample,
    warn: sampleSize < 4,
    team,
    yards: { kinds, value: kind },
    numbers: (
      <Band team={team} Player={kind === "passing" ? LoadedQuarterback : HighReceiver}>
        <Big main value={average} label={`${kind} yards per game`} />
        <Big value={sampleSize >= 3 ? trends.last3[kind].yardsPerGame : null} label="last 3 games" />
        <Big value={sampleSize >= 5 ? trends.last5[kind].yardsPerGame : null} label="last 5 games" />
        <Big value={String(volume)} label={label} />
        <Big value={String(season[kind].touchdowns)} label="touchdowns" />
      </Band>
    ),
    parts: [{
      name: `${sentence(kind)} yards by week`,
      items: averageKey(average),
      body: (
        <Chart
          phone={phone}
          title={`${sentence(kind)} yards`}
          team={team}
          average={average}
          items={averageKey(average)}
          bars={playerBars(log, kind, cutoffWeek)}
        />
      ),
    }],
    note: sampleSize < 4 && log.warnings.join(" "),
  };
}

function matchupView({ player, defense, opponent, team, week, message, status }: Matchup, stat: Choice["stat"], phone: boolean): View {
  const own = team?.code ?? "";
  const other = opponent?.team ?? "";
  const kinds = yardsFor(player.position, player.games);
  const kind = pickYards(kinds, stat);
  const sample = count(player.sampleSize, "player game");
  if (phone && !defense)
    return { title: status === "BYE" ? "Bye week" : "No matchup", sample: "Try another week or player.", warn: true, note: message };
  if (!defense || !kind) return { title: phone ? player.playerName : message || player.playerName, sample: kind ? sample : noYards };
  const allowed = kind === "rushing" ? "rushing" : "passing";
  const average = player.trends.season[kind].yardsPerGame;
  const theirs = defense[`${allowed}YardsAllowed`].perGame;
  const Player = kind === "passing" ? LoadedQuarterback : StrideReceiver;
  const longTabs = kinds.length > 2; // They leave no room for the key.
  return {
    title: `${lastName(player.playerName)} vs. ${city(other)}`,
    sample: `${sample}, ${count(defense.sampleSize, "defense game")}`,
    warn: Math.min(player.sampleSize, defense.sampleSize) < 4,
    yards: { kinds, value: kind },
    numbers: (
      <div className={styles.pair}>
        <div style={sideStyle(own)}>
          <strong>{phone ? lastName(player.playerName) : player.playerName}</strong>
          <dl>
            <Big main value={average} label={phone ? "yards per game" : `${kind} yards per game`} />
          </dl>
          <div aria-hidden className={styles.player}>
            <Player {...kit(own)} />
          </div>
        </div>
        <div data-defense style={sideStyle(other)}>
          <strong>{city(other)}{!phone && " defense"}</strong>
          <dl>
            <Big main value={theirs} label={phone ? "allowed per game" : `${allowed} yards allowed per game`} />
          </dl>
          <div aria-hidden className={styles.player}>
            <PressDefender {...kit(other, jerseysClash(own, other))} />
          </div>
        </div>
      </div>
    ),
    parts: [
      {
        name: `${sentence(kind)} yards`,
        items: longTabs ? undefined : averageKey(average),
        body: (
          <Chart
            phone={phone}
            ownKey={longTabs}
            title={`${sentence(kind)} yards`}
            team={own}
            average={average}
            items={averageKey(average)}
            bars={playerBars(player, kind, week)}
          />
        ),
      },
      {
        name: "Allowed",
        items: longTabs ? undefined : averageKey(theirs),
        body: (
          <Chart
            phone={phone}
            ownKey={longTabs}
            title={`${sentence(allowed)} yards allowed`}
            team={other}
            average={theirs}
            items={averageKey(theirs)}
            bars={weekly(
              defense.games.map((g) => ({ week: g.week, yards: g[`${allowed}YardsAllowed`] })),
              week,
              () => (defense.warnings.length ? "none" : "bye"),
            )}
          />
        ),
      },
    ],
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

function similarView(data: Similar, selected: string, select: (key: string) => void, phone: boolean): View {
  const group = data.similarMatchups;
  if (phone && !group?.gameCount)
    return {
      title: "No similar matchups",
      sample: "Try another week or player.",
      warn: true,
      note: [...new Set([...(group ? [] : [data.message]), ...(group?.warnings ?? []), ...data.warnings])].join(" "),
    };
  if (!group)
    return {
      title: data.message || "No similar matchups qualified",
      sample: data.warnings.join(" "),
      warn: true,
      numbers: (
        <Band team={data.team?.code}>
          <Big main value={null} label="No similar matchups qualified" />
        </Band>
      ),
    };
  const { games, summary, defense, position, playerCount, gameCount, limits } = group;
  const tabs =
    position === "QB"
      ? ["passingYards", "attempts", "completions", "carries", "rushingYards"]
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
        : phone ? `${below} of ${compared.length} fell short`
        : `${below} of ${compared.length} similar ${playerCount === gameCount ? role + (compared.length === 1 ? "" : "s") : "games"} fell short against ${city(defense)}`,
    sample: `${count(playerCount, "comparable player")}, ${playerCount === gameCount && gameCount ? "1 game each" : count(gameCount, "game")}`,
    warn: playerCount < 4,
    tabs: { names: tabs.map((k) => labels[k]), value: tabs.indexOf(key), select: (index) => select(tabs[index]) },
    numbers: (
      <Band team={defense} Player={SwatDefender}>
        <Big main value={avg?.gameAverage ?? null} label={`${unit}${phone ? "" : " per game"} vs. ${city(defense)}`} />
        <Big value={avg?.priorAverage ?? null} label={phone ? "average before" : "average entering the game"} />
      </Band>
    ),
    parts: [{
      name: labels[key],
      body: (
        <div className={styles.peers}>
          <div>
            {!phone && (
              <div className={styles.metrics}>
                {tabs.map((k) => (
                  <button key={k} aria-pressed={key === k} onClick={() => select(k)}>
                    {labels[k]}
                  </button>
                ))}
              </div>
            )}
            <small>vs. {defense}</small>
            <small><i />Avg</small>
            <small>Diff</small>
          </div>
          {rows.map(({ playerId, playerName, team, week, stat }) => (
            <div key={playerId + week}>
              <span>
                <TeamHelmet code={team} />
                <span>{playerName}</span>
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
      ),
    }],
    note: (
      <>
        {limitsText.length > 0 && `Matched within ${new Intl.ListFormat("en").format(limitsText)}. `}
        {warnings.join(" ")}
      </>
    ),
  };
}

function absenceView(report: Absence, stats: Stats | undefined, stat: Choice["stat"], phone: boolean): View {
  const split = report.teammateAbsence;
  if (!split) return { title: "No teammates available", sample: phone ? "Try another week or player." : "Small sample", warn: true };
  const { played, didNotPlay: out, unknownWeeks, difference, teammate } = split;
  const name = lastName(teammate.playerName);
  const kinds = (stats ? yardsFor(stats.position, stats.games) : allYards).filter((kind) => `${kind}Yards` in difference);
  if (stats && !kinds.length) return { title: report.playerName, sample: noYards };
  const kind = pickYards(kinds, stat) ?? "receiving";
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
  const items: KeyItem[] = [
    [`${name} in`],
    ...(confirmed ? [[phone ? "Out" : `${name} out`, "absent"] as KeyItem] : []),
    ...(unknownWeeks.length ? [["Unconfirmed", "muted"] as KeyItem] : []),
  ];
  const small = `Small sample: ${count(out.gameCount, "game")} without`;
  const unconfirmed = "An absence is confirmed when the snap report shows zero snaps. Missing reports stay unconfirmed.";
  return {
    title: phone
      ? !confirmed ? "No confirmed games"
        : delta == null ? `With and without ${name}`
        : `${decimal(Math.abs(delta))} ${delta < 0 ? "fewer" : "more"} yards`
      : !confirmed
      ? `No confirmed games without ${name}`
      : delta == null
        ? `With and without ${name}`
        : `${lastName(report.playerName)} had ${decimal(Math.abs(delta))} ${delta < 0 ? "fewer" : "more"} ${kind} yards without ${name}`,
    sample: phone
      ? !confirmed && excluded ? excluded : small
      : `${small} ${name}${excluded ? ", " + excluded : ""}`,
    warn: true,
    yards: { kinds, value: kind },
    numbers: (
      <div className={styles.pair}>
        {[played, out].map((group, i) => (
          <div key={i} style={sideStyle(team)} data-split data-none={!group.gameCount || undefined}>
            <strong>
              {i ? "Without" : "With"} {name}
            </strong>
            <dl>
              <Big
                main
                value={group.gameCount ? group.averages[key] : null}
                label={
                  group.gameCount
                    ? `yards${phone ? "" : " per game"}, ${count(group.gameCount, "game")}`
                    : `0 confirmed${phone ? "" : " games"}`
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
    ),
    parts: [
      {
        name: confirmed ? "By week" : "Yards by week",
        items: bars && kinds.length < 2 ? items : undefined,
        body: bars
          ? <Chart phone={phone} ownKey={kinds.length > 1} title={`${sentence(kind)} yards`} team={team} bars={bars} items={items} />
          : <p className={styles.block}>Couldn’t load weekly stats.</p>,
      },
      ...(confirmed ? [{
        name: "Per game",
        body: (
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
                  <code data-up={change == null ? undefined : change >= 0}>{change != null && share(k) ? diff(change * 100) + " pp" : diff(change)}</code>
                </div>
              );
            })}
          </div>
        ),
      }] : []),
    ],
    team,
    note: !confirmed ? unconfirmed : phone && excluded && `${excluded}.`,
  };
}

function SignalChart({ player, season, week, phone }: { player: SignalPlayer; season: number; week: number; phone: boolean }) {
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
        phone={phone}
        ownKey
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

function signalsView(page: SignalPage, index: number, choice: Choice, phone: boolean): View {
  const player = page.items[index];
  if (!player)
    return { title: phone ? "No signals found" : "No signals for this search", sample: "Try another week, position or team.", warn: phone };
  const signal = player.signals[0];
  if (!signal)
    return { title: player.playerName, sample: "His own role held steady. See connections in the response." };
  const { metric, recentWeeks, earlierWeeks } = signal;
  const { name, share } = metrics[metric];
  return {
    title: phone ? player.playerName : `${player.playerName}’s ${change(signal)}`,
    sample: phone ? sentence(change(signal)) : `Last ${recentWeeks.length} games vs. previous ${earlierWeeks.length}`,
    numbers: (
      <Band team={player.team} Player={player.position === "QB" ? LoadedQuarterback : StrideReceiver}>
        <Big
          main
          value={amount(metric, signal.recentAverage)}
          label={`${name}${share ? "" : " per game"}, last ${recentWeeks.length}`}
        />
        <Big value={amount(metric, signal.earlierAverage)} label={`previous ${earlierWeeks.length}`} />
      </Band>
    ),
    parts: [
      {
        name: labels[metric],
        body: <SignalChart key={player.playerId} player={player} season={choice.season} week={choice.week} phone={phone} />,
      },
      {
        name: "Teammates",
        body: (
          <div className={styles.mates}>
            {!phone ? <h3>Teammates</h3> : player.teammates.length > 0 && (
              <div>
                <small>Previous</small>
                <small>Last {recentWeeks.length}</small>
              </div>
            )}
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
        ),
      },
    ],
  };
}

function replayView({ weeks }: SeasonReplay, stat: Choice["stat"], phone: boolean): View {
  const latest = weeks.at(-1);
  const kinds = yardsFor(latest?.player.position ?? "", weeks.flatMap(({ actual }) => actual.game ?? []));
  const kind = pickYards(kinds, stat);
  if (!latest || !kind) return { title: "No games to replay", sample: latest ? noYards : "Try another season." };
  const bars = replayBars(weeks, kind);
  if (phone && bars.every(({ value }) => value === null)) return { title: "No games to replay", sample: "Try another season.", warn: true };
  const compared = bars.filter(({ value, average }) => value !== null && average !== null);
  const beat = compared.filter(({ tone }) => !tone).length;
  const first = bars.find(({ value, average }) => value !== null && average === null);
  return {
    title: compared.length
      ? phone ? `${beat} of ${compared.length} above average`
      : `${lastName(latest.playerName)} topped his ${kind} average in ${beat} of ${count(compared.length, "game")}`
      : "No games to compare",
    sample: "Yards vs. average entering each week",
    warn: compared.length < 4,
    yards: { kinds, value: kind },
    numbers: (
      <Band team={latest.team?.code} Player={DivingReceiver}>
        <Big main value={String(beat)} label="above average" />
        <Big main={phone} value={String(compared.length - beat)} label="below average" />
      </Band>
    ),
    parts: [{
      name: "Yards",
      body: (
        <Chart
          season
          phone={phone}
          ownKey
          title={`${sentence(kind)} yards`}
          team={latest.team?.code}
          bars={bars}
          items={replayKey}
        />
      ),
    }],
    team: latest.team?.code,
    note: first && `Week ${first.week} has no average yet.`,
  };
}

export function Result({
  endpoint,
  loading,
  choice,
  data,
  stats,
  stat,
  onStat,
  toggle,
  code,
  phone,
  children,
}: {
  choice: Choice;
  data: unknown;
  stats?: Stats;
  endpoint: string;
  loading?: string;
  stat: Choice["stat"];
  onStat: (stat: Yards) => void;
  toggle: ReactNode;
  code: boolean;
  phone: boolean;
  children: ReactNode;
}) {
  const [metric, setMetric] = useState("");
  const [tab, setTab] = useState({ feature: "", index: 0 });
  const tabsId = useId();
  const [signal, setSignal] = useState({ path: "", index: 0 });
  const path = toPath(choice);
  const index = signal.path === path ? signal.index : 0;
  const length = data !== undefined && choice.feature === "signals" ? (data as SignalPage).items.length : 0;
  function view(): View {
    if (data === undefined) return { title: endpoint, sample: "" };
    if (choice.week === 1 && choice.feature !== "replay")
      return {
        title: "No games yet",
        sample: phone ? "Try Week 2 or later." : choice.feature === "absence" ? "Small sample: no games before Week 1." : "No games before Week 1.",
        warn: true,
      };
    switch (choice.feature) {
      case "stats":
        return statsView(data as Stats, stat, phone);
      case "matchup":
        return matchupView(data as Matchup, stat, phone);
      case "similar":
        return similarView(data as Similar, metric, setMetric, phone);
      case "absence":
        return absenceView(data as Absence, stats, stat, phone);
      case "signals":
        return signalsView(data as SignalPage, index, choice, phone);
      case "replay":
        return replayView(data as SeasonReplay, stat, phone);
    }
  }
  const { title, sample, warn, numbers, parts = [], yards, tabs, team = "", note } = view();
  const refreshing = !!loading && data !== undefined;
  const pager = length > 0 && !code && (
    <div className={styles.pager} inert={!phone && refreshing}>
      <button aria-label="Previous player" disabled={!index} onClick={() => setSignal({ path, index: index - 1 })}>
        <ChevronLeft size={phone ? 18 : 16} />
      </button>
      {index + 1} of {length}
      <button
        aria-label="Next player"
        disabled={index + 1 >= length}
        onClick={() => setSignal({ path, index: index + 1 })}
      >
        <ChevronRight size={phone ? 18 : 16} />
      </button>
    </div>
  );

  function onePart() {
    // The chosen tab stays while only the week or the player changes.
    const open = !tabs && tab.feature === choice.feature && tab.index < parts.length ? tab.index : 0;
    const show = (index: number) => setTab({ feature: choice.feature, index });
    // There's no room for a second switch, so the first part gets one tab for each kind of yards.
    const kinds = yards && yards.kinds.length > 1 ? yards.kinds : [];
    const extra = Math.max(0, kinds.length - 1);
    const { names, value, select } = tabs ?? {
      names: [...kinds.map(sentence), ...parts.slice(kinds.length && 1).map(({ name }) => name)],
      value: open ? open + extra : Math.max(0, kinds.findIndex((kind) => kind === yards?.value)),
      select: (index: number) => {
        show(Math.max(0, index - extra));
        if (kinds[index]) onStat(kinds[index]);
      },
    };
    const part = parts[open];
    const tabbed = names.length > 1;
    return (
      <>
        {(part || pager) && (
          <div className={styles.strip} style={sideStyle(team)}>
            {tabbed
              ? <Tabs id={tabsId} label="Part of the result" tabs={names} value={value} onChange={select} />
              : <h3>{part?.name}</h3>}
            {pager || (part?.items && <Key items={part.items} />)}
          </div>
        )}
        {part && (
          <div {...(tabbed && { role: "tabpanel", id: `${tabsId}-panel`, "aria-labelledby": `${tabsId}-${value}` })}>
            {part.body}
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <header className={styles.head}>
        <div aria-live={loading ? "off" : "polite"}>
          <h2 inert={refreshing}>{title}</h2>
          <p data-warn={!loading && warn} aria-hidden={!!loading}>
            {!loading && warn && <TriangleAlert size={14} />}
            {loading ?? sample}
          </p>
        </div>
        <div>
          {!phone && pager}
          {!phone && !code && yards && yards.kinds.length > 1 && (
            <div role="group" aria-label="Yards" className={styles.toggle} inert={refreshing}>
              {yards.kinds.map((kind) => (
                <button key={kind} aria-pressed={kind === yards.value} onClick={() => onStat(kind)}>{sentence(kind)}</button>
              ))}
            </div>
          )}
          {toggle}
        </div>
      </header>
      {code ? children : data !== undefined && (
        <div key={path} className={styles.visual} inert={refreshing}>
          {numbers}
          {phone ? onePart()
            : parts.length > 1 ? <div className={styles.halves}>{parts.map(({ name, body }) => <Fragment key={name}>{body}</Fragment>)}</div>
            : parts[0]?.body}
          {note && <p className={styles.note}>{note}</p>}
        </div>
      )}
    </>
  );
}
