"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import type { Absence } from "../api-types";
import Dropdown from "../dropdown";
import { recall } from "../playground-client";
import { features } from "../site-links";
import TeamHelmet from "../team-helmet";
import { city, teams } from "../teams";
import CodePanel, { docs } from "./code-panel";
import LoadingBar from "./loading-bar";
import PhoneControls from "./phone-controls";
import PlayerPicker, { lastName, type Player } from "./player-picker";
import TeamList from "./team-list";
import { Result, playerInfo } from "./results";
import {
  clampWeek, defaults, firstWeek, merge, named, parse, positions, toHref, toPath, type Choice, type Start,
} from "./url-state";
import { usePhone } from "./use-phone";
import { useAnswer } from "./use-request";
import { EveryWeek, WeekPicker } from "./week-field";
import styles from "./playground.module.css";

function loadingText({ feature, week }: Choice) {
  if (feature === "replay") return "Loading Weeks 1 to 18";
  return week === 1 ? "Loading Week 1" : `Loading data through Week ${week - 1}`;
}

const teamOptions = [
  { id: "all", label: "All teams" },
  ...Object.entries(teams)
    .sort(([, a], [, b]) => a.name.localeCompare(b.name))
    .map(([code, { name }]) => ({ id: code, label: name, code, icon: <TeamHelmet code={code} /> })),
];
const positionOptions = positions.map(({ id, label }) => ({ id, label, code: id === "all" ? undefined : id }));

/** The height of the phone's controls. */
const CONTROLS = 131;

type Calendar = { seasons: number[]; current?: { season: number; week: number } };

/** The seasons with data, newest first, and the week being played now. Undefined until both requests have answered. */
function useCalendar() {
  const [calendar, setCalendar] = useState<Calendar>();
  useEffect(() => {
    Promise.all([recall("/api/v1/seasons"), recall("/api/v1/seasons/current")]).then(([list, now]) => {
      const current = "data" in now ? (now.data as { season: number | null; week: number | null }) : undefined;
      setCalendar({
        seasons: "data" in list ? (list.data as number[]) : [],
        current: current?.season && current.week ? { season: current.season, week: current.week } : undefined,
      });
    });
  }, []);
  return calendar;
}

/** The season being played, or the newest one with data between seasons and before the first games are in. */
function startFrom({ seasons, current }: Calendar): Start {
  if (current && (!seasons.length || seasons.includes(current.season))) return current;
  return { season: seasons[0] ?? defaults.season };
}

function useRecent(player?: Player) {
  const [recent, setRecent] = useState<Player[]>([]);
  const { playerId, name, team, position } = player ?? {};
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("presnap:recent") ?? "[]");
      if (Array.isArray(saved))
        setRecent(saved.filter((p) => typeof p?.name === "string" && typeof p.playerId === "string").slice(0, 4));
    } catch {}
  }, []);
  useEffect(() => {
    if (!playerId || !name) return;
    setRecent((list) =>
      [{ playerId, name, team, position }, ...list.filter((p) => p.playerId !== playerId)].slice(0, 4),
    );
  }, [playerId, name, team, position]);
  useEffect(() => {
    try {
      if (recent.length) localStorage.setItem("presnap:recent", JSON.stringify(recent));
    } catch {}
  }, [recent]);
  return recent;
}

// The split only includes a name and ID. Match by ID in case two players share a name.
function TeammateLabel({ teammate, team }: { teammate: Absence["teammateOptions"][number]; team: string }) {
  const { playerName, position } = teammate;
  return (
    <span className={styles.person}>
      <TeamHelmet code={team} />
      <span>
        {playerName}
        <small>{[position, city(team)].filter(Boolean).join(", ")}</small>
      </span>
    </span>
  );
}

/** Waits for the season and week to open on, unless the URL names both. */
export default function Playground() {
  const params = useSearchParams();
  const calendar = useCalendar();
  const { season, week } = named(params);
  if (!calendar && (season === undefined || week === undefined)) {
    return <p role="status" className={`page-width ${styles.opening}`}>Finding the current week</p>;
  }
  return <Builder calendar={calendar} />;
}

function Builder({ calendar }: { calendar?: Calendar }) {
  const params = useSearchParams();
  const query = params.toString();
  const start = calendar && startFrom(calendar);
  const [draft, setDraft] = useState(() => parse(params, start));
  const [lastQuery, setLastQuery] = useState(query);
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState<Player>();
  const [code, setCode] = useState(false);
  const phone = usePhone();
  const result = useRef<HTMLElement>(null);
  const lastMove = useRef(0);
  const changedAt = useRef<number | null>(null); // Where the page was scrolled to at the last change.
  if (query !== lastQuery) {
    setLastQuery(query);
    const next = merge(draft, parse(params, start));
    if (toHref(next) !== toHref(draft)) setDraft(next);
  }

  const { feature, week, season, player, without } = draft;
  const { answer, pending, notice, loads } = useAnswer(draft, attempt);
  const live = answer && "data" in answer.run ? answer.run : undefined;
  const opened = live && answer ? playerInfo(answer.choice, live.data, answer.stats) : undefined;
  const selected = picked?.playerId === player ? picked : undefined;
  const recent = useRecent(selected ?? opened);
  const previous = recent.filter((p) => p.playerId !== player).slice(0, 3);
  const current = selected ?? [opened, ...recent].find((p) => p?.playerId === player);
  // Keeps the chosen season selectable while the list loads, or if it can't.
  const listed = calendar?.seasons ?? [];
  const seasons = listed.includes(season) ? listed : [season, ...listed].sort((a, b) => b - a);
  // A finished season has no current week.
  const currentWeek = calendar?.current?.season === season ? calendar.current.week : undefined;
  const replay = feature === "replay";
  const signals = feature === "signals";
  const doc = docs[feature];
  const target = notice?.choice ?? answer?.choice ?? draft;
  // The last result stays, with its own choice, until the next one is ready.
  const displayed = live && answer ? answer.choice : target;
  const loading =
    notice &&
    (notice.slow
      ? "Still loading"
      : displayed.feature === target.feature
        ? loadingText(target)
        : `Loading ${docs[target.feature].name.toLowerCase()}`);

  useEffect(() => {
    const reset = () => {
      lastMove.current = 0;
    };
    window.addEventListener("popstate", reset);
    return () => window.removeEventListener("popstate", reset);
  }, []);

  // After the visitor's limit for the minute, the same request goes out again by itself.
  const retryIn = !pending && answer && "error" in answer.run ? answer.run.retryIn : undefined;
  useEffect(() => {
    if (!retryIn) return;
    const timer = setTimeout(() => setAttempt((count) => count + 1), (retryIn + 1) * 1000);
    return () => clearTimeout(timer);
  }, [retryIn, answer]);

  useEffect(() => {
    result.current?.scrollTo(0, 0);
  }, [answer, code]);

  // On phones a much shorter result can end above the screen and take the controls with it. This brings both back.
  useLayoutEffect(() => {
    const from = changedAt.current;
    changedAt.current = null;
    if (!phone || from === null || window.scrollY > from) return;
    const { top, bottom } = result.current!.getBoundingClientRect();
    if (bottom < CONTROLS + 70) window.scrollBy(0, top - CONTROLS - 10);
  }, [answer, code, phone]);

  function change(part: Partial<Choice>) {
    const next = { ...draft, ...part };
    if (part.player || part.season || (part.week === 1 && !part.feature)) next.without = "";
    if (toHref(next) === toHref(draft)) return;
    const now = Date.now();
    const replace = part.week && !part.feature && now - lastMove.current < 300;
    lastMove.current = part.week && !part.feature ? now : 0;
    changedAt.current = window.scrollY;
    setDraft(next);
    window.history[replace ? "replaceState" : "pushState"](null, "", toHref(next));
  }

  function pick(person: Player) {
    setPicked(person);
    change({ player: person.playerId });
  }
  const open = (id: Choice["feature"]) => change({ feature: id, week: clampWeek(id, week) });
  const controls = { week, first: firstWeek(feature), onChange: (week: number) => change({ week }) };
  const seasonField = (
    <Dropdown
      label="Season"
      value={String(season)}
      options={seasons.map((s) => ({ id: String(s), label: String(s) }))}
      onChange={(value) => change({ season: Number(value) })}
    />
  );
  const positionField = (
    <Dropdown
      label="Position"
      value={draft.position}
      options={positionOptions}
      selected={phone ? (draft.position === "all" ? "All" : draft.position) : undefined}
      onChange={(position) => change({ position })}
    />
  );
  const teamField = (
    <Dropdown label="Team" value={draft.team} options={teamOptions} onChange={(team) => change({ team })} />
  );
  const when = (arrows?: ReactNode, distance = "") => (
    <div className={styles.when}>
      <p>
        <strong>{replay ? "Season" : "Week"}</strong>
        {distance}
        {replay ? "Weeks 1 to 18" : week === 1 ? "No games yet" : `Data through Week ${week - 1}`}
      </p>
      <div>
        {seasonField}
        {arrows}
      </div>
    </div>
  );
  const options = answer?.choice.player === player && answer.choice.season === season ? answer.options : undefined;

  const teammate = options?.find((t) => t.playerId === without);
  const split = answer?.choice.feature === "absence" && live ? (live.data as Absence).teammateAbsence : undefined;
  const sharedTeam =
    answer?.stats?.games.findLast((game) => split?.played.weeks.includes(game.week))?.team ?? current?.team;
  const teammateField = options?.length ? (
    <Dropdown
      label="Teammate"
      value={without}
      options={options.map((t) => ({ id: t.playerId, label: t.playerName, code: t.position ?? undefined }))}
      selected={
        phone
          ? teammate && lastName(teammate.playerName)
          : teammate && sharedTeam && <TeammateLabel teammate={teammate} team={sharedTeam} />
      }
      onChange={(without) => change({ without })}
    />
  ) : phone ? (
    <p><span className="sr-only">Teammate</span><span>{pending ? "Loading…" : "None available"}</span></p>
  ) : (
    <p>
      Teammate
      <br />
      {pending ? "Loading…" : "None available"}
    </p>
  );
  return (
    <div className={`page-width ${styles.playground}`}>
      {phone ? (
        <PhoneControls
          choice={draft} current={current} recent={previous} currentWeek={currentWeek}
          onFeature={open} onPick={pick} onWeek={controls.onChange}
          season={seasonField} position={positionField} team={teamField} teammate={teammateField}
        />
      ) : (
        <aside className={styles.builder}>
          <nav aria-label="Endpoints" className={styles.features}>
            <strong>Endpoints</strong>
            {features.map(({ id, label, description, Icon }) => (
              <button
                key={id}
                aria-current={id === feature ? "page" : undefined}
                onClick={() => open(id)}
              >
                <Icon aria-hidden size={16} />
                <span>
                  {label}
                  <small>{description}</small>
                </span>
              </button>
            ))}
          </nav>
          <div className={styles.fields}>
            {signals ? (
              <>
                {positionField}
                {teamField}
                <small>Signals start at Week {firstWeek(feature)} so there are enough games to compare.</small>
              </>
            ) : (
              <>
                <PlayerPicker recent={previous} onPick={pick} />
                <TeamList choice={draft} current={current} onPick={pick} />
              </>
            )}
            {feature === "absence" && teammateField}
          </div>
          <a href={doc.href}>
            {doc.name} docs
            <ArrowUpRight aria-hidden size={16} />
          </a>
        </aside>
      )}

      <div className={styles.right} data-replay={replay || undefined}>
        {!phone && (
          <section className={styles.week} aria-label="Season and week">
            {replay ? (
              <>
                {when()}
                <EveryWeek />
              </>
            ) : (
              <WeekPicker {...controls} current={currentWeek}>{when}</WeekPicker>
            )}
          </section>
        )}
        <span className={styles.status} role="status" aria-live="polite">
          {loading ?? (!pending && answer && "error" in answer.run ? answer.run.error : "")}
        </span>
        <div className={styles.resultBox}>
          {(notice || live) && <LoadingBar key={loads} done={!notice} />}
          <section
            ref={result}
            className={styles.result}
            data-replay={displayed.feature === "replay" || undefined}
            aria-label="Result"
            aria-busy={pending}
          >
            {!notice && answer && "error" in answer.run ? (
              <div className={styles.block}>
                <h2>{retryIn ? "Request limit reached" : "That request didn’t work"}</h2>
                <p>{answer.run.error}{retryIn && " The result will load by itself when the minute is up."}</p>
                <button className="action secondary" disabled={pending} onClick={() => setAttempt(attempt + 1)}>
                  Try again
                </button>
              </div>
            ) : (
              <div className={styles.answer} data-first={!live || undefined}>
                <Result
                  choice={displayed}
                  data={live?.data}
                  stats={answer?.stats}
                  endpoint={docs[target.feature].name}
                  loading={loading}
                  code={code}
                  phone={phone}
                  stat={draft.stat}
                  onStat={(stat) => change({ stat })}
                  toggle={phone ? (
                    <button
                      className={styles.toggleOne}
                      onClick={() => { changedAt.current = window.scrollY; setCode(!code); }}
                    >
                      {code ? "Result" : "Code"}
                    </button>
                  ) : (
                    <div role="group" aria-label="Response view" className={styles.toggle}>
                      <button aria-pressed={!code} onClick={() => setCode(false)}>
                        Result
                      </button>
                      <button aria-pressed={code} onClick={() => setCode(true)}>
                        Code
                      </button>
                    </div>
                  )}
                >
                  {code && <CodePanel path={toPath(target)} body={live?.body} data={live?.data} stale={!!notice} />}
                </Result>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
