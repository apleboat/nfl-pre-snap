"use client";

import { useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import type { Matchup, Metric, PlayerLog, SeasonReplay, Signal, SignalPage, SignalPlayer, Stats, Yards } from "../api-types";
import { OpenReceiver, PressDefender } from "../illustrations";
import { weekRange } from "../matchup-chart";
import ReplayChart, { replayRows } from "../replay-chart";
import { city, jerseysClash, kit, teams } from "../teams";
import WeekBars, { type WeekBar } from "../week-bars";
import shared from "../research.module.css";
import styles from "./playground.module.css";
import { useRequest } from "./use-request";

const count = (number: number, noun: string) => `${number} ${noun}${number === 1 ? "" : "s"}`;
const list = (weeks: number[]) => `${weeks.length === 1 ? "Week" : "Weeks"} ${weeks.join(", ")}`;

/** The yards a position is known for. Null for defenders, linemen and kickers. */
function yardsFor(position: string): Yards | null {
  if (position === "QB") return "passing";
  if (["RB", "HB", "FB"].includes(position)) return "rushing";
  return ["WR", "TE"].includes(position) ? "receiving" : null;
}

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
  ({ "--side": teams[code]?.side, "--fill": teams[code]?.chart, "--number": teams[code]?.chart }) as CSSProperties;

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
  const notes = [
    average !== null && defense?.sampleSize ? "Each chart has its own scale." : null,
    hasGap(bars) && player.sampleSize ? gapNote : null,
    restAverage === null ? null : `${rest === "rushing" ? "Rushing" : "Passing"} yards allowed: ${restAverage.toFixed(1)} a game.`,
  ].filter(Boolean);

  return (
    <div className={styles.matchup}>
      <div className={styles.teams}>
        <div style={sideStyle(own)}>
          {own ? <TeamName code={own} /> : <h2>Team unknown</h2>}
          <p>
            <span className={styles.full}>{player.playerName}</span>
            <span className={styles.brief}>{lastName(player.playerName)}</span>
          </p>
          <svg aria-hidden viewBox="0 0 192 172"><OpenReceiver {...kit(own)} /></svg>
        </div>
        <div data-defense style={sideStyle(other)}>
          {other ? (
            <>
              <TeamName code={other} />
              <p>{allowed === "rushing" ? "Run" : "Pass"} defense</p>
              <svg aria-hidden viewBox="0 0 152 172"><PressDefender {...kit(other, jerseysClash(own, other))} /></svg>
            </>
          ) : (
            <h2>{status === "BYE" ? "Bye week" : "No opponent"}</h2>
          )}
        </div>
      </div>
      <div className={styles.halves}>
        <div style={sideStyle(own)}>
          {!kind ? <p>{noYards}</p> : average === null ? (
            <p>No earlier games in {data.season}, so there is no average yet. Try a later week.</p>
          ) : (
            <>
              <dl><Big main value={average} label={`${kind} yards a game`} /></dl>
              <WeekBars height={104} bars={bars} />
            </>
          )}
        </div>
        <div data-defense style={sideStyle(other)}>
          {!defense ? (
            <p>{data.message} {status === "BYE" ? "Pick another week to see a defense." : "Try another season or week."}</p>
          ) : defense[`${allowed}YardsAllowed`].perGame === null ? (
            <p>This defense hasn’t played yet in {data.season}, so there is no average. Try a later week.</p>
          ) : (
            <>
              <dl><Big main value={defense[`${allowed}YardsAllowed`].perGame} label={`${allowed} yards allowed a game`} /></dl>
              <WeekBars
                height={104}
                // A team plays every week except its bye. With results missing, the gap could be either.
                bars={weekly(defense.games.map((game) => ({ week: game.week, yards: game[`${allowed}YardsAllowed`] })),
                  week, defense.warnings.length ? "none" : "bye")}
              />
            </>
          )}
        </div>
      </div>
      {(notes.length > 0 || warnings.length > 0) && (
        <div className={styles.notes}>
          {notes.length > 0 && <p>{notes.join(" ")}</p>}
          <Caveats items={warnings} />
        </div>
      )}
    </div>
  );
}

export function StatsResult({ data }: { data: Stats }) {
  const { playerName, position, sampleSize, trends, cutoffWeek, season } = { ...data, season: data.trends.season };
  const kind = yardsFor(position);
  if (!sampleSize || !kind) {
    return (
      <div className={styles.block}>
        <h2>{playerName}</h2>
        <p>{sampleSize ? noYards : `No games before Week ${cutoffWeek} of this season. Pick a later week or another season.`}</p>
      </div>
    );
  }
  const bars = playerBars(data, kind, cutoffWeek);
  const volume = kind === "passing" ? { value: season.passing.completions, label: "completions" }
    : kind === "rushing" ? { value: season.rushing.carries, label: "carries" }
    : { value: season.receiving.receptions, label: "catches" };

  return (
    <div className={styles.block}>
      <h2>{playerName}</h2>
      <p>{kind[0].toUpperCase() + kind.slice(1)} yards, {weekRange(1, cutoffWeek - 1)}</p>
      <WeekBars height={170} bars={bars} />
      <dl className={styles.numbers}>
        <Big main value={season[kind].yardsPerGame} label="yards a game" />
        <Big value={sampleSize >= 3 ? trends.last3[kind].yardsPerGame : null} label="last 3 games" />
        <Big value={sampleSize >= 5 ? trends.last5[kind].yardsPerGame : null} label="last 5 games" />
        <Big value={String(volume.value)} label={volume.label} />
        <Big value={String(season[kind].touchdowns)} label={`${kind} touchdowns`} />
      </dl>
      {hasGap(bars) && <p>{gapNote}</p>}
      <Caveats items={data.warnings} />
    </div>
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

const sentence = (text: string) => text[0].toUpperCase() + text.slice(1);

function change({ metric, direction, recentAverage, earlierAverage }: Signal) {
  const ratio = earlierAverage > 0 ? recentAverage / earlierAverage : 1;
  const verb = direction === "up"
    ? ratio > 3 ? "more than tripled" : ratio > 2 ? "more than doubled" : "went up"
    : ratio < 0.5 ? "fell by more than half" : "went down";
  return `${sentence(metrics[metric].name)} ${verb} in his last 3 games`;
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
  if (!signal) {
    return (
      <div className={styles.block}>
        <h2>{player.playerName}, {player.team}</h2>
        <p>His own role held steady. The change is in his connection with a teammate, listed under “connections” in the JSON.</p>
      </div>
    );
  }
  const { metric, earlierWeeks, recentWeeks, recentValues, sensitiveWeeks } = signal;
  const games = "data" in log ? (log.data as Stats).games : [];
  const known = new Map<number, number | null>(games.map((game) => [game.week, game[metric]]));
  recentWeeks.forEach((number, index) => known.set(number, recentValues[index]));
  const bars = [...earlierWeeks, ...recentWeeks].sort((a, b) => a - b).filter((number) => known.has(number)).map((number) => {
    const value = known.get(number) ?? null;
    return { week: number, value: value !== null && metrics[metric].share ? Math.round(value * 100) : value };
  });
  const caveats = [
    player.changedTeams && "He changed teams this season.",
    sensitiveWeeks.length > 0 && `This depends on ${list(sensitiveWeeks)}. Without that game, the change would be too small to flag.`,
    "error" in log && "Couldn’t load his earlier games, so the chart only has the last 3.",
  ].filter((item) => typeof item === "string");

  return (
    <>
      <div className={styles.block}>
        <h2>{player.playerName}, {player.team}</h2>
        <p>{change(signal)}</p>
        <div className={styles.trend}>
          <dl className={styles.numbers}>
            <Big value={amount(metric, signal.earlierAverage)} label={count(earlierWeeks.length, "earlier game")} />
            <Big main value={amount(metric, signal.recentAverage)} label="last 3 games" />
          </dl>
          <WeekBars height={74} bars={bars} />
        </div>
        {metrics[metric].share && <p>The bars are percentages.</p>}
        {others.map((other) => (
          <p key={other.metric}>{sentence(metrics[other.metric].name)} also changed: <Shift signal={other} /></p>
        ))}
        <Caveats items={caveats} />
      </div>
      <div className={styles.block}>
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
  const { playerName, player } = weeks[weeks.length - 1];
  const kind = yardsFor(player.position);
  const rows = kind ? replayRows(weeks, kind) : [];
  const compared = rows.filter((row) => row.yards !== null && row.average !== null);
  const beat = compared.filter((row) => row.yards! >= row.average!).length;
  const first = rows.find((row) => row.yards !== null && row.average === null);
  const byes = rows.filter((row) => row.missing === "bye" && row.yards === null).map((row) => row.week);

  return (
    <div className={styles.block}>
      <h2>{playerName}, {season}</h2>
      {!kind ? <p>{noYards}</p> : !rows.some((row) => row.yards !== null) ? (
        <p>No games to replay in {season}. Pick another season.</p>
      ) : (
        <>
          <p>{sentence(kind)} yards each week against his average before it</p>
          <div className={shared.compact}><ReplayChart weeks={weeks} kind={kind} /></div>
          <div className={styles.summary}>
            <h3>He beat his average {count(beat, "time")} and missed it {count(compared.length - beat, "time")}</h3>
            <p>
              {first && `Week ${first.week} has no earlier games to compare. `}
              {byes.length > 0 && `${list(byes)} was a bye.`}
            </p>
          </div>
        </>
      )}
    </div>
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
