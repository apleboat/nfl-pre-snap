import { useEffect, useState } from "react";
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
    return () => { outdated = true; };
  }, [key, path]);

  return answer?.key === key ? answer.run : waiting;
}
