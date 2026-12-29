"use client";

import { useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import type { Matchup, Metric, PlayerLog, SeasonReplay, Signal, SignalPage, SignalPlayer, Stats, Yards } from "../api-types";
import {
  DivingReceiver, HighReceiver, LoadedQuarterback, OpenReceiver, PressDefender, StrideReceiver,
} from "../illustrations";
import { weekRange } from "../matchup-chart";
import ReplayChart, { replayRows } from "../replay-chart";
import { city, jerseysClash, kit, teams } from "../teams";
import WeekBars, { type WeekBar } from "../week-bars";
import shared from "../research.module.css";
import styles from "./playground.module.css";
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
  QB: "quarterback", RB: "running back", HB: "running back", FB: "fullback", WR: "wide receiver", TE: "tight end",
};

/** "Detroit, wide receiver". Leaves out whatever isn't known. */
const about = (team: string | undefined, position: string) =>
  [team && (teams[team]?.name ?? team), positionNames[position] ?? position].filter(Boolean).join(", ");

const noYards = "This page charts yards for quarterbacks, running backs, receivers and tight ends. Everything else about this player is in the JSON.";

/** Every week before the cutoff, with a gap where there was no game. */
function weekly(games: { week: number; yards: number | null }[], before: number, missing: string): WeekBar[] {
  return Array.from({ length: before - 1 }, (_, index) => {
    const game = games.find(({ week }) => week === index + 1);
    return { week: index + 1, value: game?.yards ?? null, missing: game ? undefined : missing };
  });
}

const playerBars = ({ games }: PlayerLog, kind: Yards, before: number) =>
  weekly(games.map((game) => ({ week: game.week, yards: game[`${kind}Yards`] })), before, "none");

const hasGap = (bars: WeekBar[]) => bars.some(({ missing }) => missing === "none");
const gapNote = "“none” means no game that week: a bye, or a game he missed.";

function Big({ value, label, main }: { value: string | number | null; label: string; main?: boolean }) {
  return (
    <div className={styles.big} data-main={main || undefined}>
      <dt>{label}</dt>
      <dd>{typeof value === "number" ? value.toFixed(1) : value ?? "n/a"}</dd>
    </div>
  );
}

const poses = { high: HighReceiver, stride: StrideReceiver, dive: DivingReceiver };

/** The top of a result: the team's color, the player standing on it and the main numbers. */
function Band({ team = "", name, detail, more, position, pose, children }: {
  team?: string;
  name: string;
  detail: string;
  /** Follows the detail where there is room for it. */
  more?: string;
  position: string;
  pose: keyof typeof poses;
  children?: React.ReactNode;
}) {
  const passing = position === "QB";
  const Player = passing ? LoadedQuarterback : poses[pose];
  return (
    <div className={styles.band} style={sideStyle(team)}>
      <h2>{name}</h2>
      <p>{detail}{more && <span className={shared.wide}>{more}</span>}</p>
      {children && <dl>{children}</dl>}
      <div aria-hidden className={styles.player} data-pose={passing ? "pass" : pose}><Player {...kit(team)} /></div>
    </div>
  );
}

/** A chart with its title. */
function Chart({ title, text, team = "", children }: { title: string; text?: string; team?: string; children: React.ReactNode }) {
  return (
    <div className={styles.chart} style={sideStyle(team)}>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

function Caveats({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className={styles.caveats}>
      {items.map((item) => <li key={item}><TriangleAlert aria-hidden size={18} />{item}</li>)}
    </ul>
  );
}

const lastName = (name: string) => name.split(" ").slice(1).join(" ") || name;

const TeamName = ({ code }: { code: string }) => (
  <h2>
    <span className={styles.full}>{teams[code]?.name ?? code}</span>
    <span className={styles.brief}>{city(code)}</span>
  </h2>
);

const sideStyle = (code: string) =>
  ({ "--side": teams[code]?.side, "--fill": teams[code]?.chart }) as CSSProperties;

export function MatchupResult({ data }: { data: Matchup }) {
  const { player, defense, opponent, team, week, status } = data;
  const own = team?.code ?? "";
  const other = opponent?.team ?? "";
  const kind = yardsFor(player.position);
  const average = kind && player.trends.season[kind].yardsPerGame;
  const bars = kind ? playerBars(player, kind, week) : [];
  const allowed = kind === "rushing" ? "rushing" : "passing";
  const rest = allowed === "rushing" ? "passing" : "rushing";
  const restAverage = defense?.[`${rest}YardsAllowed`].perGame ?? null;
  // The halves already say when there is no average.
  const warnings = data.warnings.filter((warning) => !warning.endsWith("averages are unavailable."));
  const theirs = defense && defense[`${allowed}YardsAllowed`].perGame;
  const range = week > 1 ? weekRange(1, week - 1) : undefined;
  const notes = [
    average !== null && theirs !== null ? "Each chart has its own scale." : null,
    hasGap(bars) && player.sampleSize ? gapNote : null,
    restAverage === null ? null : `${city(other)} also allowed ${restAverage.toFixed(1)} ${rest} yards a game.`,
  ].filter(Boolean);

  return (
    <>
      <div className={styles.teams}>
        <div style={sideStyle(own)}>
          {own ? <TeamName code={own} /> : <h2>Team unknown</h2>}
          <p>
            <span className={styles.full}>{player.playerName}</span>
            <span className={styles.brief}>{lastName(player.playerName)}</span>
          </p>
          {average !== null && <dl><Big main value={average} label={`${kind} yards a game`} /></dl>}
          <div aria-hidden className={styles.player}><OpenReceiver {...kit(own)} /></div>
        </div>
        <div data-defense style={sideStyle(other)}>
          {other ? (
            <>
              <TeamName code={other} />
              <p>{allowed === "rushing" ? "Run" : "Pass"} defense</p>
              {theirs !== null && <dl><Big main value={theirs} label={`${allowed} yards allowed a game`} /></dl>}
              <div aria-hidden className={styles.player}><PressDefender {...kit(other, jerseysClash(own, other))} /></div>
            </>
          ) : (
            <h2>{status === "BYE" ? "Bye week" : "No opponent"}</h2>
          )}
        </div>
      </div>
      <div className={styles.halves}>
        <Chart title={kind ? `His ${kind} yards` : player.playerName} text={average === null ? undefined : range} team={own}>
          {!kind ? <p>{noYards}</p> : average === null ? (
            <p>No earlier games in {data.season}, so there is no average yet. Try a later week.</p>
          ) : <WeekBars bars={bars} />}
        </Chart>
        <Chart
          title={other ? `${sentence(allowed)} yards ${city(other)} allowed` : status === "BYE" ? "No game this week" : "No defense to show"}
          text={theirs === null ? undefined : range}
          team={other}
        >
          {!defense ? (
            <p>{data.message} {status === "BYE" ? "Pick another week to see a defense." : "Try another season or week."}</p>
          ) : theirs === null ? (
            <p>This defense hasn’t played yet in {data.season}, so there is no average. Try a later week.</p>
          ) : (
            <WeekBars
              // A team plays every week except its bye. With results missing, the gap could be either.
              bars={weekly(defense.games.map((game) => ({ week: game.week, yards: game[`${allowed}YardsAllowed`] })),
                week, defense.warnings.length ? "none" : "bye")}
            />
          )}
        </Chart>
      </div>
      {(notes.length > 0 || warnings.length > 0) && (
        <div className={styles.notes}>
          {notes.length > 0 && <p>{notes.join(" ")}</p>}
          <Caveats items={warnings} />
        </div>
      )}
    </>
  );
}

export function StatsResult({ data }: { data: Stats }) {
  const { playerName, position, sampleSize, trends, cutoffWeek, games } = data;
  const { season } = trends;
  const kind = yardsFor(position);
  const team = games.at(-1)?.team;
  const band = { team, name: playerName, detail: about(team, position), position, pose: "high" } as const;
  if (!sampleSize || !kind) {
    return (
      <>
        <Band {...band} />
        <div className={styles.block}>
          <p>{sampleSize ? noYards : `No games before Week ${cutoffWeek} of this season. Pick a later week or another season.`}</p>
        </div>
      </>
    );
  }
  const bars = playerBars(data, kind, cutoffWeek);
  const volume = kind === "passing" ? { value: season.passing.completions, label: "completions" }
    : kind === "rushing" ? { value: season.rushing.carries, label: "carries" }
    : { value: season.receiving.receptions, label: "catches" };

  return (
    <>
      <Band {...band}>
        <Big main value={season[kind].yardsPerGame} label={`${kind} yards a game`} />
        <Big value={sampleSize >= 3 ? trends.last3[kind].yardsPerGame : null} label="last 3 games" />
        <Big value={sampleSize >= 5 ? trends.last5[kind].yardsPerGame : null} label="last 5 games" />
        <Big value={String(volume.value)} label={volume.label} />
        <Big value={String(season[kind].touchdowns)} label={`${kind} touchdowns`} />
      </Band>
      <Chart title={`${sentence(kind)} yards`} text={weekRange(1, cutoffWeek - 1)} team={team}>
        <WeekBars bars={bars} />
        {hasGap(bars) && <p>{gapNote}</p>}
        <Caveats items={data.warnings} />
      </Chart>
    </>
  );
}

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
  const verb = direction === "up"
    ? ratio > 3 ? "more than tripled" : ratio > 2 ? "more than doubled" : "went up"
    : ratio < 0.5 ? "fell by more than half" : "went down";
  return `His ${metrics[metric].name} ${verb} in his last 3 games.`;
}

const Shift = ({ signal }: { signal: Signal }) => (
  <span className={styles.shift}>
    {amount(signal.metric, signal.earlierAverage)} to{" "}
    <b data-direction={signal.direction}>{amount(signal.metric, signal.recentAverage)}</b>
  </span>
);

function SignalCard({ player, season, week }: { player: SignalPlayer; season: number; week: number }) {
  const [signal, ...others] = player.signals;
  // The signals response only has averages for the earlier weeks. The game log has each week.
  const log = useRequest(`/api/players/${player.playerId}/stats?season=${season}&week=${week}`);
  const band = {
    team: player.team, name: player.playerName, detail: about(player.team, player.position),
    position: player.position, pose: "stride",
  } as const;
  if (!signal) {
    return (
      <>
        <Band {...band} />
        <div className={styles.block}>
          <p>His own role held steady. The change is in his connection with a teammate, listed under “connections” in the JSON.</p>
        </div>
      </>
    );
  }
  const { metric, earlierWeeks, recentWeeks, recentValues, sensitiveWeeks } = signal;
  const games = "data" in log ? (log.data as Stats).games : [];
  const known = new Map<number, number | null>(games.map((game) => [game.week, game[metric]]));
  recentWeeks.forEach((number, index) => known.set(number, recentValues[index]));
  const bars = [...earlierWeeks, ...recentWeeks].sort((a, b) => a - b).filter((number) => known.has(number)).map((number) => {
    const value = known.get(number) ?? null;
    return {
      week: number,
      value: value !== null && metrics[metric].share ? Math.round(value * 100) : value,
      muted: !recentWeeks.includes(number),
    };
  });
  const caveats = [
    player.changedTeams && "He changed teams this season.",
    sensitiveWeeks.length > 0 && `This depends on ${list(sensitiveWeeks)}. Without that game, the change would be too small to flag.`,
    "error" in log && "Couldn’t load his earlier games, so the chart only has the last 3.",
  ].filter((item) => typeof item === "string");

  const { name, share } = metrics[metric];
  const unit = share ? name : `${name} a game`;

  return (
    <>
      <Band {...band} more={`. ${change(signal)}`}>
        <Big main value={amount(metric, signal.recentAverage)} label={`${unit}, last 3`} />
        <Big value={amount(metric, signal.earlierAverage)} label={`${unit}, ${earlierWeeks.length} before`} />
      </Band>
      <div className={styles.halves}>
        <Chart
          title={`${sentence(name)} each game`}
          text={`The last 3 games are in color${share ? ". The bars are percentages" : ""}`}
          team={player.team}
        >
          <WeekBars bars={bars} />
          {others.map((other) => (
            <p key={other.metric}>{sentence(metrics[other.metric].name)} also changed: <Shift signal={other} /></p>
          ))}
          <Caveats items={caveats} />
        </Chart>
        <div className={styles.chart}>
          <h3>What changed around him</h3>
          {player.teammates.length === 0 && <p>No big changes for his teammates in the same games.</p>}
          <ul className={styles.teammates}>
            {player.teammates.map(({ player: mate, change: shift }) => (
              <li key={mate.playerId}>
                <span>{mate.playerName}, {mate.position} <small>{metrics[shift.metric].name}</small></span>
                <Shift signal={shift} />
              </li>
            ))}
          </ul>
          <div className={styles.absence}>
            <TriangleAlert aria-hidden size={19} />
            <div>
              {player.absences.length === 0 ? (
                <>
                  <h4>No confirmed absences</h4>
                  <p>An absence needs snap reports showing zero for all 3 games. A missing report stays unknown.</p>
                </>
              ) : player.absences.map(({ player: mate, recentWeeks: weeks }) => (
                <p key={mate.playerId}><b>{mate.playerName}, {mate.position}</b> had zero snaps in {list(weeks)}.</p>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export function SignalsResult({ data, season, week, index, onIndex }: {
  data: SignalPage;
  season: number;
  week: number;
  index: number;
  onIndex: (index: number) => void;
}) {
  const player = data.items[index];
  if (!player) {
    return (
      <div className={styles.block}>
        <h2>No signals for this search</h2>
        <p>{data.status} Try another week, position or team.</p>
      </div>
    );
  }
  const last = data.items.length - 1;

  return (
    <>
      <div className={styles.pager}>
        <p aria-live="polite">
          Player {index + 1} of {data.items.length}, biggest change first
          {data.total > data.items.length && `. ${data.total} players matched in all.`}
        </p>
        <button type="button" aria-label="Previous player" disabled={index === 0} onClick={() => onIndex(index - 1)}>
          <ChevronLeft aria-hidden size={18} />
        </button>
        <button type="button" aria-label="Next player" disabled={index === last} onClick={() => onIndex(index + 1)}>
          <ChevronRight aria-hidden size={18} />
        </button>
      </div>
      <SignalCard key={player.playerId} player={player} season={season} week={week} />
    </>
  );
}

export function ReplayResult({ data }: { data: SeasonReplay }) {
  const { season, weeks } = data;
  const { playerName, player, team } = weeks[weeks.length - 1];
  const kind = yardsFor(player.position);
  const rows = kind ? replayRows(weeks, kind) : [];
  const compared = rows.filter((row) => row.yards !== null && row.average !== null);
  const beat = compared.filter((row) => row.yards! >= row.average!).length;
  const missed = compared.length - beat;
  const first = rows.find((row) => row.yards !== null && row.average === null);
  const byes = rows.filter((row) => row.missing === "bye" && row.yards === null).map((row) => row.week);
  const played = rows.some((row) => row.yards !== null);
  const text = [
    first && `Week ${first.week} has no earlier games to compare.`,
    byes.length > 0 && `${list(byes)} was a bye.`,
  ].filter(Boolean).join(" ");

  return (
    <>
      <Band
        team={team?.code}
        name={playerName}
        detail={played ? "Did he beat the average he took into each week?" : about(team?.code, player.position)}
        position={player.position}
        pose="dive"
      >
        {played && (
          <>
            <Big main value={String(beat)} label={`${beat === 1 ? "week" : "weeks"} he beat it`} />
            <Big main value={String(missed)} label={`${missed === 1 ? "week" : "weeks"} he missed it`} />
          </>
        )}
      </Band>
      {!kind ? <div className={styles.block}><p>{noYards}</p></div> : !played ? (
        <div className={styles.block}><p>No games to replay in {season}. Pick another season.</p></div>
      ) : (
        <Chart title={`${sentence(kind)} yards, all ${weeks.length} weeks`} text={text} team={team?.code}>
          <div className={shared.compact}>
            <ReplayChart weeks={weeks} kind={kind} legend={{ short: "Missed it", average: "Average before that week" }} />
          </div>
        </Chart>
      )}
    </>
  );
}

/** The line above each result: how many games it rests on. */
export function basis(feature: string, data: unknown, index: number) {
  if (feature === "matchup") {
    const { player, defense } = data as Matchup;
    return `Based on ${count(player.sampleSize, "player game")}${defense ? ` and ${count(defense.sampleSize, "defense game")}` : ""}`;
  }
  if (feature === "stats") return `Based on ${count((data as Stats).sampleSize, "game")}`;
  if (feature === "replay") {
    const played = (data as SeasonReplay).weeks.filter(({ actual }) => actual.game).length;
    return `Based on ${count(played, "game")}, one cutoff per week`;
  }
  const player = (data as SignalPage).items[index];
  const signal = player?.signals[0];
  return signal
    ? `Based on ${count(signal.earlierWeeks.length + signal.recentWeeks.length, "game")} for ${lastName(player.playerName)}`
    : count((data as SignalPage).total, "matching player");
}
