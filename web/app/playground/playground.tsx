"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight, Hash, History, Users } from "lucide-react";
import type { Matchup, SeasonReplay, SignalPage, Stats } from "../api-types";
import CopyButton from "../copy-button";
import Dropdown from "../dropdown";
import { request } from "../playground-client";
import RequestBar, { RunButton } from "../request-bar";
import { apiUrl } from "../requests";
import StatusBadge from "../status-badge";
import TeamHelmet from "../team-helmet";
import { teams } from "../teams";
import CodePanel from "./code-panel";
import PlayerPicker from "./player-picker";
import { basis, MatchupResult, ReplayResult, SignalsResult, StatsResult } from "./results";
import {
  clampWeek, defaults, firstWeek, merge, parse, positions, toHref, toPath, type Choice,
} from "./url-state";
import { useRequest } from "./use-request";
import { EveryWeek, WeekStepper, WeekStrip } from "./week-field";
import styles from "./playground.module.css";

const features = [
  { id: "stats", label: "Stats", Icon: Hash },
  { id: "matchup", label: "Matchup", Icon: Users },
  { id: "signals", label: "Signals", Icon: ArrowUpRight },
  { id: "replay", label: "Replay", Icon: History },
] as const;

const teamOptions = [
  { id: "all", label: "All teams" },
  ...Object.entries(teams)
    .sort(([, a], [, b]) => a.name.localeCompare(b.name))
    .map(([code, { name }]) => ({ id: code, label: name, code, icon: <TeamHelmet code={code} /> })),
];
const positionOptions = positions.map(({ id, label }) => ({ id, label, code: id === "all" ? undefined : id }));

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

  const base = apiUrl || "https://presnap.dev";
  const weekField = {
    week: draft.week,
    first: firstWeek(shown.feature),
    onChange: (week: number) => change({ week }),
  };

  return (
    <div className={`page-width ${styles.playground}`}>
      <section aria-label="Request" className={styles.builder}>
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
        <div className={styles.choices}>
          <div className={styles.fields} data-signals={shown.feature === "signals" || undefined}>
            {shown.feature === "signals" ? (
              <>
                <Dropdown label="Position" value={draft.position} options={positionOptions} onChange={(position) => change({ position })} />
                <Dropdown label="Team" value={draft.team} options={teamOptions} onChange={(team) => change({ team })} />
              </>
            ) : (
              <PlayerPicker
                playerId={draft.player}
                name={nameOf(draft.player) || draft.player}
                onPick={({ playerId, name }) => {
                  setNames({ ...names, [playerId]: name });
                  change({ player: playerId });
                }}
              />
            )}
            <Dropdown
              label="Season"
              value={String(draft.season)}
              options={seasons.map((season) => ({ id: String(season), label: String(season) }))}
              onChange={(season) => change({ season: Number(season) })}
            />
            {shown.feature === "replay" ? (
              <div className={styles.week}>
                <span>Week</span>
                <p className={styles.stepper}>Every week</p>
              </div>
            ) : (
              <WeekStepper {...weekField} />
            )}
          </div>
          {shown.feature === "replay" ? <EveryWeek /> : <WeekStrip {...weekField} />}
        </div>
        <RequestBar base={base} path={next}>
          <CopyButton iconOnly key={next} text={`${base}${next}`} label="Copy URL" />
          <RunButton running={running} onRun={send} />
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
      </section>

      <CodePanel feature={shown.feature} path={path} body={live?.body} data={live?.data} />
    </div>
  );
}
