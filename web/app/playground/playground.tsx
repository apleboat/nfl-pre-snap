"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Hash, History, Users } from "lucide-react";
import type { Matchup, SeasonReplay, SignalPage, Stats } from "../api-types";
import CopyButton from "../copy-button";
import { request } from "../playground-client";
import RequestBar, { RunButton } from "../request-bar";
import { apiUrl } from "../requests";
import StatusBadge from "../status-badge";
import { teams } from "../teams";
import CodePanel from "./code-panel";
import PlayerPicker from "./player-picker";
import { basis, MatchupResult, ReplayResult, SignalsResult, StatsResult } from "./results";
import {
  clampWeek, defaults, FIRST_SIGNAL_WEEK, firstWeek, LAST_WEEK, merge, parse, positions, toHref, toPath, type Choice,
} from "./url-state";
import { useRequest } from "./use-request";
import styles from "./playground.module.css";

const features = [
  { id: "stats", label: "Stats", Icon: Hash },
  { id: "matchup", label: "Matchup", Icon: Users },
  { id: "signals", label: "Signals", Icon: ArrowUpRight },
  { id: "replay", label: "Replay", Icon: History },
] as const;

const byName = Object.entries(teams).sort(([, a], [, b]) => a.name.localeCompare(b.name));

function Select({ label, value, grow, onChange, children }: {
  label: string;
  value: string | number;
  grow?: boolean;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <div className={styles.field} data-grow={grow || undefined}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.select}>
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>{children}</select>
        <ChevronDown aria-hidden size={18} />
      </div>
    </div>
  );
}

function WeekStepper({ choice, onChange }: { choice: Choice; onChange: (week: number) => void }) {
  const { feature, week } = choice;
  const min = firstWeek(feature);
  return (
    <div className={styles.field} data-week>
      <span id="week-label">Week</span>
      <div role="group" aria-labelledby="week-label" className={styles.stepper}>
        <button type="button" aria-label="Previous week" disabled={week <= min} onClick={() => onChange(week - 1)}>
          <ChevronLeft aria-hidden size={18} />
        </button>
        <span aria-live="polite"><span className={styles.before}>Before Week </span>{week}</span>
        <button type="button" aria-label="Next week" disabled={week >= LAST_WEEK} onClick={() => onChange(week + 1)}>
          <ChevronRight aria-hidden size={18} />
        </button>
      </div>
    </div>
  );
}

function useSeasons(selected: number) {
  const [seasons, setSeasons] = useState<number[]>([]);
  useEffect(() => {
    request("/api/seasons").then((run) => { if ("data" in run) setSeasons(run.data as number[]); });
  }, []);
  // Keeps the chosen season selectable while the list loads, or if it can't.
  return seasons.includes(selected) ? seasons : [selected, ...seasons].sort((a, b) => b - a);
}

export default function Playground() {
  const router = useRouter();
  const params = useSearchParams();
  const query = params.toString();
  // The URL holds the request on screen. The draft holds what the visitor is choosing next.
  const shown = parse(params);
  const [draft, setDraft] = useState(shown);
  const [lastQuery, setLastQuery] = useState(query);
  const [attempt, setAttempt] = useState(0);
  const [names, setNames] = useState<Record<string, string>>({ [defaults.player]: "Amon-Ra St. Brown" });
  const [signal, setSignal] = useState({ path: "", index: 0 });
  if (query !== lastQuery) {
    setLastQuery(query);
    setDraft(merge(draft, shown));
  }

  const path = toPath(shown);
  const next = toPath(draft);
  const run = useRequest(path, attempt);
  const live = "data" in run ? run : null;
  const running = "running" in run;
  const seasons = useSeasons(draft.season);
  const index = signal.path === path ? signal.index : 0;

  // A shared link only has the player's id. The answer has the name.
  const answeredName = !live || shown.feature === "signals" ? undefined
    : shown.feature === "replay" ? (live.data as SeasonReplay).weeks[0]?.playerName
    : (live.data as Stats | Matchup).playerName;
  const nameOf = (id: string) => names[id] ?? (id === shown.player && answeredName) ?? id;
  if (answeredName && !names[shown.player]) setNames({ ...names, [shown.player]: answeredName });

  const change = (part: Partial<Choice>) => setDraft({ ...draft, ...part });

  function send() {
    if (next === path) setAttempt(attempt + 1);
    if (toHref(draft) !== `/playground?${query}`) router.push(toHref(draft), { scroll: false });
  }

  return (
    <div className={styles.playground}>
      <nav aria-label="Features" className={styles.features}>
        {features.map(({ id, label, Icon }) => (
          <Link
            key={id}
            href={toHref({ ...draft, feature: id, week: clampWeek(id, draft.week) })}
            scroll={false}
            aria-current={id === shown.feature ? "page" : undefined}
          >
            <Icon aria-hidden size={17} /> {label}
          </Link>
        ))}
      </nav>

      <section aria-label="Request" className={styles.builder}>
        <div className={styles.choices}>
          {shown.feature === "signals" ? (
            <>
              <Select grow label="Position" value={draft.position} onChange={(position) => change({ position })}>
                {positions.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </Select>
              <Select grow label="Team" value={draft.team} onChange={(team) => change({ team })}>
                <option value="all">All teams</option>
                {byName.map(([code, { name }]) => <option key={code} value={code}>{name}</option>)}
              </Select>
            </>
          ) : (
            <PlayerPicker
              name={nameOf(draft.player) || draft.player}
              onPick={({ playerId, name }) => {
                setNames({ ...names, [playerId]: name });
                change({ player: playerId });
              }}
            />
          )}
          <Select label="Season" value={draft.season} onChange={(season) => change({ season: Number(season) })}>
            {seasons.map((season) => <option key={season}>{season}</option>)}
          </Select>
          {shown.feature === "replay" ? (
            <div className={styles.field} data-week>
              <span>Week</span>
              <p className={styles.fixed}>Every week</p>
            </div>
          ) : (
            <WeekStepper choice={draft} onChange={(week) => change({ week })} />
          )}
          <RunButton running={running} onRun={send} />
          {shown.feature === "signals" && (
            <p className={styles.hint}>
              Signals start at Week {FIRST_SIGNAL_WEEK}, once there are enough games to compare the last 3 with earlier ones.
            </p>
          )}
        </div>
        <RequestBar base={apiUrl || "https://presnap.dev"} path={next}>
          <CopyButton iconOnly key={next} text={`${apiUrl || "https://presnap.dev"}${next}`} label="Copy URL" />
        </RequestBar>
      </section>

      <section aria-label="Result" aria-busy={running} className={styles.result}>
        <div className={styles.resultBar}>
          <h2>{live ? basis(shown.feature, live.data, index) : running ? "Loading" : "No result"}</h2>
          <span role="status">
            {live ? <StatusBadge tone="live" detail="200 OK" />
              : running ? <span className="sr-only">Loading</span>
              : <StatusBadge tone="error" />}
          </span>
        </div>
        {next !== path && !running && (
          <p className={styles.outdated}>You changed the request. Press Run to update this result.</p>
        )}
        <div className={styles.columns}>
          <div className={styles.visual}>
            {running ? (
              <p className={styles.waiting}>Waiting for the API…</p>
            ) : "error" in run ? (
              <div className={styles.block} role="alert">
                <h2>That request didn’t work</h2>
                <p>{run.error}</p>
                <p>Check the choices above, or send it again.</p>
                <button type="button" className="action secondary" onClick={() => setAttempt(attempt + 1)}>Try again</button>
              </div>
            ) : shown.feature === "matchup" ? (
              <MatchupResult data={run.data as Matchup} />
            ) : shown.feature === "stats" ? (
              <StatsResult data={run.data as Stats} />
            ) : shown.feature === "replay" ? (
              <ReplayResult data={run.data as SeasonReplay} />
            ) : (
              <SignalsResult
                data={run.data as SignalPage}
                season={shown.season}
                week={shown.week}
                index={index}
                onIndex={(to) => setSignal({ path, index: to })}
              />
            )}
          </div>
          <CodePanel path={path} body={live?.body} data={live?.data} />
        </div>
      </section>
    </div>
  );
}
