"use client";

import { useState } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import type { Matchup, SignalPage, Stats } from "./api-types";
import CodeTabs, { Code, samples } from "./code-tabs";
import CopyButton from "./copy-button";
import { risingTargets, SignalsResult, StatsResult } from "./demo-results";
import matchupExample from "./examples/matchup.json";
import signalsExample from "./examples/signals.json";
import statsExample from "./examples/stats.json";
import MatchupChart, { weekRange } from "./matchup-chart";
import { fetchResponse } from "./playground-client";
import RequestBar from "./request-bar";
import { apiUrl } from "./requests";
import StatusBadge from "./status-badge";
import styles from "./research.module.css";

const LAST_WEEK = 18;

const presets = [
  {
    id: "matchup",
    label: "Amon-Ra before Week 6",
    about: "Amon-Ra St. Brown, DET",
    week: 6,
    path: (week: number) => `/api/players/00-0036963/matchup?season=2025&week=${week}`,
    example: matchupExample as unknown,
  },
  {
    id: "signals",
    label: "Who’s getting more work in Week 13",
    about: "All wide receivers",
    week: 13,
    path: (week: number) => `/api/signals?season=2025&week=${week}&position=WR`,
    example: signalsExample as unknown,
  },
  {
    id: "stats",
    label: "Was the research right?",
    about: "Michael Wilson, ARI",
    week: 13,
    path: (week: number) => `/api/players/00-0038559/stats?season=2025&week=${week}&includeActual=true`,
    example: statsExample as unknown,
  },
] as const;

type Preset = (typeof presets)[number];
type View = "result" | "json" | "curl" | "js";
type Run = { running: true } | { body: string; data: unknown } | { error: string };

const views = [
  { id: "result", label: "Result" },
  { id: "json", label: "JSON" },
  { id: "curl", label: "curl" },
  { id: "js", label: "JavaScript", short: "JS" },
] as const;

async function request(path: string): Promise<Run> {
  if (!apiUrl) {
    return { error: "This page isn’t connected to an API yet. The three presets still show saved examples." };
  }
  try {
    const { body, ok, status } = await fetchResponse(`${apiUrl}${path}`);
    const data = JSON.parse(body);
    return ok ? { body, data } : { error: `The API answered ${status}: ${data.detail ?? "no reason given"}.` };
  } catch (error) {
    if (error instanceof SyntaxError) return { error: "The API sent something that isn’t JSON. Try again in a minute." };
    const slow = error instanceof DOMException && error.name === "TimeoutError";
    return { error: slow ? "The API took longer than 10 seconds. Try again." : "Couldn’t reach the API. Check that it’s running, then try again." };
  }
}

/** The three facts beside every result. A null count means the response can't say. */
function describe(preset: Preset, data: unknown) {
  if (!data) return { games: null, caveats: null, note: "Run the request to check" };
  if (preset.id === "signals") {
    const top = risingTargets(data as SignalPage)[0];
    if (!top) return { games: null, caveats: null, note: "No player to describe" };
    const { player, signal } = top;
    const caveats = [
      player.changedTeams && "Changed teams this season",
      signal.sensitiveWeeks.length > 0 && `Depends on ${signal.sensitiveWeeks.map((week) => `Week ${week}`).join(", ")}`,
    ].filter((caveat) => typeof caveat === "string");
    return {
      games: signal.recentWeeks.length + signal.earlierWeeks.length,
      caveats,
      note: `For ${player.playerName}`,
    };
  }
  if (preset.id === "stats") {
    const { sampleSize, warnings } = data as Stats;
    return { games: sampleSize, caveats: warnings, note: "Result is kept separate" };
  }
  const { player, warnings } = data as Matchup;
  return { games: player.sampleSize, caveats: warnings, note: "Under 4 games adds a warning" };
}

function nextGame(data: Matchup) {
  if (!data.opponent || !data.team) return data.status === "BYE" ? "Bye week" : "No next game found";
  const { team, venue } = data.opponent;
  const own = data.team.code;
  return `Next game: ${venue === "HOME" ? `${team} at ${own}` : `${own} ${venue === "AWAY" ? "at" : "vs"} ${team}`}`;
}

export default function DemoCard() {
  const [preset, setPreset] = useState<Preset>(presets[0]);
  const [week, setWeek] = useState<number>(preset.week);
  const [view, setView] = useState<View>("result");
  // Answers are stored under the request they belong to, so a slow or old one can't show for another.
  const [runs, setRuns] = useState<Record<string, Run>>({});

  const path = preset.path(week);
  const run = runs[path];
  const live = run && "body" in run ? run : null;
  const error = run && "error" in run ? run.error : null;
  const isExample = !live && week === preset.week;
  const data = live ? live.data : isExample ? preset.example : null;
  const code = samples(path);
  const text = view === "curl" ? code.curl : view === "js" ? code.js
    : live ? live.body : data ? JSON.stringify(data, null, 2) : "";
  const { games, caveats, note } = describe(preset, data);

  async function send() {
    setRuns((all) => ({ ...all, [path]: { running: true } }));
    const result = await request(path);
    setRuns((all) => ({ ...all, [path]: result }));
  }

  const facts = [
    { name: "Games used", value: games ?? "n/a", notes: [week > 1 ? weekRange(1, week - 1) : "No earlier weeks"] },
    { name: "Weeks left out", value: LAST_WEEK + 1 - week, notes: [weekRange(week, LAST_WEEK)] },
    { name: "Caveats", value: caveats ? caveats.length || "None" : "n/a", notes: [...(caveats ?? []), note] },
  ];

  return (
    <div className={styles.card}>
      <div role="group" aria-label="Example requests" className={styles.presets}>
        {presets.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={option.id === preset.id}
            onClick={() => { setPreset(option); setWeek(option.week); }}
          >
            {option.label}
            {option.id === preset.id && <Check aria-hidden size={17} />}
          </button>
        ))}
      </div>

      <div className={styles.requestArea}>
        <div className={styles.weekRow}>
          <div role="group" aria-label="Week" className={styles.stepper}>
            <button type="button" aria-label="Previous week" disabled={week === 1} onClick={() => setWeek(week - 1)}>
              <ChevronLeft aria-hidden size={18} />
            </button>
            <span aria-live="polite">Before Week {week}</span>
            <button type="button" aria-label="Next week" disabled={week === LAST_WEEK} onClick={() => setWeek(week + 1)}>
              <ChevronRight aria-hidden size={18} />
            </button>
          </div>
          <span className={styles.context}>
            {preset.id === "matchup" && data ? nextGame(data as Matchup) : preset.about}
          </span>
          <div aria-hidden className={styles.strip}>
            {Array.from({ length: LAST_WEEK }, (_, index) => index + 1).map((number) => (
              <span key={number} data-state={number < week ? "used" : number === week ? "line" : undefined} />
            ))}
          </div>
        </div>
        <RequestBar path={path} running={Boolean(run && "running" in run)} onRun={send} />
      </div>

      <div className={styles.responseBar}>
        <CodeTabs label="Response view" tabs={views} value={view} onChange={setView} />
        <div className={styles.responseMeta}>
          <span role="status">
            {live ? <StatusBadge tone="live" />
              : isExample ? <StatusBadge tone="example" />
              : error ? <StatusBadge tone="error" /> : null}
          </span>
          <CopyButton
            key={`${path} ${view}`}
            text={text}
            label={`Copy ${view === "result" ? "result as JSON" : views.find(({ id }) => id === view)?.label}`}
          />
        </div>
      </div>

      <div className={styles.response}>
        <div className={styles.view}>
          {error && (
            <p role="alert" className={styles.error}>
              {error}{isExample && apiUrl && " This is still the saved example."}
            </p>
          )}
          {view === "curl" || view === "js" ? (
            <pre><Code text={text} language={view} /></pre>
          ) : !data ? (
            !error && (
              <div className={styles.result}>
                <h3>Nothing loaded for Week {week} yet</h3>
                <p>Press Run to ask the API. The saved example only covers Week {preset.week}.</p>
              </div>
            )
          ) : view === "json" ? (
            <pre tabIndex={0} role="region" aria-label="JSON response"><Code text={text} language="json" /></pre>
          ) : preset.id === "matchup" ? (
            <MatchupChart data={data as Matchup} />
          ) : preset.id === "signals" ? (
            <SignalsResult data={data as SignalPage} />
          ) : (
            <StatsResult data={data as Stats} />
          )}
        </div>
        <dl className={styles.facts}>
          {facts.map(({ name, value, notes }) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
              {notes.map((line) => <dd key={line}>{line}</dd>)}
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
