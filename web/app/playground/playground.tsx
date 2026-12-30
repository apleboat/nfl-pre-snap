"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import type { Absence } from "../api-types";
import Dropdown from "../dropdown";
import { request } from "../playground-client";
import { features } from "../site-links";
import TeamHelmet from "../team-helmet";
import { city, teams } from "../teams";
import CodePanel, { docs } from "./code-panel";
import LoadingBar from "./loading-bar";
import PlayerPicker, { type Player } from "./player-picker";
import TeamList from "./team-list";
import { Result, playerInfo } from "./results";
import {
  clampWeek, defaults, firstWeek, merge, named, parse, positions, toHref, toPath, type Choice, type Start,
} from "./url-state";
import { useAnswer } from "./use-request";
import { EveryWeek, WeekControl, WeekPicker } from "./week-field";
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

type Calendar = { seasons: number[]; current?: { season: number; week: number } };

/** The seasons with data, newest first, and the week being played now. Undefined until both requests have answered. */
function useCalendar() {
  const [calendar, setCalendar] = useState<Calendar>();
  useEffect(() => {
    Promise.all([request("/api/v1/seasons"), request("/api/v1/seasons/current")]).then(([list, now]) => {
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
  const [position, setPosition] = useState<string>();
  const { playerId, playerName } = teammate;
  useEffect(() => {
    let stale = false;
    request(`/api/v1/players?name=${encodeURIComponent(playerName)}`).then((run) => {
      if (!stale && "data" in run) {
        const match = (run.data as Player[]).find((p) => p.playerId === playerId);
        setPosition(match?.position ?? undefined);
      }
    });
    return () => {
      stale = true;
    };
  }, [playerId, playerName]);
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
  const [sticky, setSticky] = useState(false);
  const result = useRef<HTMLElement>(null);
  const weekPanel = useRef<HTMLElement>(null);
  const lastMove = useRef(0);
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

  useEffect(() => {
    // The bar is 56px tall. It shows once the week panel is behind it, and leaves with the result, before the footer.
    const passed = (element: HTMLElement | null) => element!.getBoundingClientRect().bottom <= 56;
    const observer = new IntersectionObserver(
      () => setSticky(passed(weekPanel.current) && !passed(result.current)),
      { rootMargin: "-56px 0px 0px" },
    );
    observer.observe(weekPanel.current!);
    observer.observe(result.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    result.current?.scrollTo(0, 0);
  }, [answer, code]);

  function change(part: Partial<Choice>) {
    const next = { ...draft, ...part };
    if (part.player || part.season || (part.week === 1 && !part.feature)) next.without = "";
    if (toHref(next) === toHref(draft)) return;
    const now = Date.now();
    const replace = part.week && !part.feature && now - lastMove.current < 300;
    lastMove.current = part.week && !part.feature ? now : 0;
    setDraft(next);
    window.history[replace ? "replaceState" : "pushState"](null, "", toHref(next));
  }

  function pick(person: Player) {
    setPicked(person);
    change({ player: person.playerId });
  }
  const open = (id: Choice["feature"]) => change({ feature: id, week: clampWeek(id, week) });
  const { label: endpoint, Icon: EndpointIcon } = features.find(({ id }) => id === feature)!;
  const controls = { week, first: firstWeek(feature), onChange: (week: number) => change({ week }) };
  const when = (arrows?: ReactNode, distance = "") => (
    <div className={styles.when}>
      <p>
        <strong>{replay ? "Season" : "Week"}</strong>
        {distance}
        {replay ? "Weeks 1 to 18" : week === 1 ? "No games yet" : `Data through Week ${week - 1}`}
      </p>
      <div>
        <Dropdown
          label="Season"
          value={String(season)}
          options={seasons.map((s) => ({ id: String(s), label: String(s) }))}
          onChange={(value) => change({ season: Number(value) })}
        />
        {arrows}
      </div>
    </div>
  );
  const options = answer?.choice.player === player && answer.choice.season === season ? answer.options : undefined;

  const teammate = options?.find((t) => t.playerId === without);
  const split = answer?.choice.feature === "absence" && live ? (live.data as Absence).teammateAbsence : undefined;
  const sharedTeam =
    answer?.stats?.games.findLast((game) => split?.played.weeks.includes(game.week))?.team ?? current?.team;
  return (
    <div className={`page-width ${styles.playground}`}>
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
          {/* Phones have no room for the list above. */}
          <div className={`${styles.compact} ${styles.phone}`}>
            <Dropdown
              label="Endpoint"
              value={feature}
              options={features.map(({ id, label, Icon }) => ({ id, label, icon: <Icon aria-hidden size={16} /> }))}
              selected={<span className={styles.person}><EndpointIcon aria-hidden size={16} /><span>{endpoint}</span></span>}
              onChange={(id) => open(id as Choice["feature"])}
            />
          </div>
          {signals ? (
            <>
              <div className={styles.compact}>
                <Dropdown
                  label="Position"
                  value={draft.position}
                  options={positionOptions}
                  onChange={(position) => change({ position })}
                />
                <Dropdown
                  label="Team"
                  value={draft.team}
                  options={teamOptions}
                  onChange={(team) => change({ team })}
                />
              </div>
              <small>Signals start at Week {firstWeek(feature)} so there are enough games to compare.</small>
            </>
          ) : (
            <>
              <PlayerPicker recent={previous} onPick={pick} />
              <TeamList choice={draft} current={current} onPick={pick} />
            </>
          )}
          {feature === "absence" &&
            (options?.length ? (
              <Dropdown
                label="Teammate"
                value={without}
                options={options.map((t) => ({ id: t.playerId, label: t.playerName }))}
                selected={
                  teammate && sharedTeam && <TeammateLabel key={without} teammate={teammate} team={sharedTeam} />
                }
                onChange={(without) => change({ without })}
              />
            ) : (
              <p>
                Teammate
                <br />
                {pending ? "Loading…" : "None available"}
              </p>
            ))}
        </div>
        <a href={doc.href}>
          {doc.name} docs
          <ArrowUpRight aria-hidden size={16} />
        </a>
      </aside>

      <div className={styles.right} data-replay={replay || undefined}>
        <section ref={weekPanel} className={styles.week} aria-label="Season and week">
          {replay ? (
            <>
              {when()}
              <EveryWeek />
            </>
          ) : (
            <WeekPicker {...controls} current={currentWeek}>{when}</WeekPicker>
          )}
        </section>
        {sticky && !replay && (
          <div className={styles.sticky}>
            <div>
              {signals ? doc.name : current?.name}
              <small>
                {signals ? draft.position : doc.name}, {season}
              </small>
            </div>
            <WeekControl {...controls} shown={week} />
          </div>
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
                <h2>That request didn’t work</h2>
                <p>{answer.run.error}</p>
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
                  toggle={
                    <div role="group" aria-label="Response view" className={styles.toggle}>
                      <button aria-pressed={!code} onClick={() => setCode(false)}>
                        Result
                      </button>
                      <button aria-pressed={code} onClick={() => setCode(true)}>
                        Code
                      </button>
                    </div>
                  }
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
