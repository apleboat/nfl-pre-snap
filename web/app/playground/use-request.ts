import { useEffect, useRef, useState } from "react";
import type { Absence, Stats } from "../api-types";
import { toHref, toPath, type Choice } from "./url-state";
import { recall, request, type Run } from "../playground-client";

const waiting: Run = { running: true };

/**
 * Sends the request when the path changes, or again when `attempt` goes up.
 * The answer is kept with the request it belongs to, so a slow one can't show under a newer request.
 */
export function useRequest(path: string, attempt = 0): Run {
  const key = `${attempt} ${path}`;
  const [answer, setAnswer] = useState<{ key: string; run: Run }>();

  useEffect(() => {
    let outdated = false;
    request(path).then((run) => {
      if (!outdated) setAnswer({ key, run });
    });
    return () => {
      outdated = true;
    };
  }, [key, path]);

  return answer?.key === key ? answer.run : waiting;
}

type Answer = {
  choice: Choice;
  run: Run;
  options?: Absence["teammateOptions"];
  stats?: Stats;
};

type Teammate = Absence["teammateOptions"][number];

const getsTheBall = ({ position }: Teammate) => ["QB", "RB", "FB", "WR", "TE"].includes(position ?? "");

/** The teammate with the most targets, for when nobody has a confirmed absence to suggest. */
async function leader(choice: Choice, options: Teammate[]) {
  const log = await recall(toPath({ ...choice, feature: "stats" }));
  const team = "data" in log && (log.data as Stats).games.at(-1)?.team;
  if (!team) return;
  const players = await recall(`/api/v1/teams/${encodeURIComponent(team)}/players?season=${choice.season}&week=${choice.week}`);
  if (!("data" in players)) return;
  for (const { playerId } of players.data as { playerId: string }[]) {
    const teammate = options.find((t) => t.playerId === playerId);
    if (teammate) return teammate;
  }
}

// The engine returns suggestions only when "without" is omitted. Validate a
// shared selection against this window before asking for its split.
async function load(choice: Choice, stale: () => boolean): Promise<Answer> {
  if (choice.feature !== "absence") return { choice, run: await recall(toPath(choice)) };
  const base = { ...choice, without: "" };
  const directory = await recall(toPath(base));
  if (!("data" in directory) || stale()) return { choice, run: directory };
  const { teammateOptions, suggestedTeammates } = directory.data as Absence;
  const ids = new Set(suggestedTeammates.map(({ teammate }) => teammate.playerId));
  const others = teammateOptions.filter((t) => !ids.has(t.playerId));
  const options = [
    ...suggestedTeammates.map((s) => s.teammate),
    ...others.filter(getsTheBall),
    ...others.filter((t) => !getsTheBall(t)),
  ];
  const without = (options.find((t) => t.playerId === choice.without)
    ?? suggestedTeammates[0]?.teammate
    ?? await leader(choice, options)
    ?? options[0])?.playerId;
  if (!without) return { choice: base, run: directory, options };
  const selected = { ...choice, without };
  const [run, log] = await Promise.all([
    recall(toPath(selected)),
    recall(toPath({ ...choice, feature: "stats" })),
  ]);
  return { choice: selected, run, options, stats: "data" in log ? (log.data as Stats) : undefined };
}

export function useAnswer(choice: Choice, attempt: number) {
  const [answer, setAnswer] = useState<Answer & { attempt: number }>();
  const pending = !answer || answer.attempt !== attempt || toPath(answer.choice) !== toPath(choice);
  const previous = useRef(choice);
  const [notice, setNotice] = useState<{ choice: Choice; slow: boolean } | undefined>(
    () => ({ choice, slow: false }),
  );
  const [loads, setLoads] = useState(0);
  const visible = !!notice;

  useEffect(() => {
    const last = previous.current;
    previous.current = choice;
    if (!pending) {
      // Returning to the last completed choice also cancels a visible loader.
      setNotice(undefined);
      return;
    }
    let stale = false;
    let reveal: ReturnType<typeof setTimeout>;
    let slow: ReturnType<typeof setTimeout>;
    const show = () => {
      setNotice({ choice, slow: false });
      setLoads((count) => count + 1);
    };
    // A loader that is already showing starts over for the new choice right away.
    // `visible` stays out of the dependencies, because it must not send the request again.
    if (visible && choice !== last) show();
    const weekChanged = choice.feature === last.feature && choice.week !== last.week;
    const timer = setTimeout(async () => {
      if (!visible) reveal = setTimeout(show, 200);
      slow = setTimeout(() => setNotice({ choice, slow: true }), 5000);
      const result = await load(choice, () => stale);
      if (stale) return;
      setNotice(undefined);
      setAnswer({ ...result, attempt });
      if (result.choice.without !== choice.without) {
        window.history.replaceState(null, "", toHref(result.choice));
      }
    }, weekChanged ? 300 : 0);
    return () => {
      stale = true;
      clearTimeout(timer);
      clearTimeout(reveal);
      clearTimeout(slow);
    };
  }, [choice, attempt, pending]);

  return { answer, pending, notice: pending ? notice : undefined, loads };
}
