import { useEffect, useRef, useState } from "react";
import type { Absence, Stats } from "../api-types";
import { toHref, toPath, type Choice } from "./url-state";
import { request, type Run } from "../playground-client";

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

// The engine returns suggestions only when "without" is omitted. Validate a
// shared selection against this window before asking for its split.
async function load(choice: Choice, stale: () => boolean): Promise<Answer> {
  if (choice.feature !== "absence") return { choice, run: await request(toPath(choice)) };
  const base = { ...choice, without: "" };
  const directory = await request(toPath(base));
  if (!("data" in directory) || stale()) return { choice, run: directory };
  const { teammateOptions, suggestedTeammates } = directory.data as Absence;
  const ids = new Set(suggestedTeammates.map(({ teammate }) => teammate.playerId));
  const options = [
    ...suggestedTeammates.map((s) => s.teammate),
    ...teammateOptions.filter((t) => !ids.has(t.playerId)),
  ];
  const without = options.find((t) => t.playerId === choice.without)?.playerId ?? options[0]?.playerId;
  if (!without) return { choice: base, run: directory, options };
  const selected = { ...choice, without };
  const [run, log] = await Promise.all([
    request(toPath(selected)),
    request(toPath({ ...choice, feature: "stats" })),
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
    const weekChanged = choice.feature === last.feature && choice.week !== last.week;
    const timer = setTimeout(async () => {
      reveal = setTimeout(() => setNotice({ choice, slow: false }), 200);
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

  // Hold the current view through the grace period, even between two slow requests.
  return { answer, pending, notice: pending ? notice : undefined };
}
