import type { CSSProperties } from "react";
import type { ReplayWeek, Yards } from "./api-types";
import styles from "./research.module.css";

const words = {
  beat: "Beat his average",
  short: "Fell short",
  none: "No earlier games",
  average: "Average going in",
};

/** What happened each week, next to the average before it. */
export const replayRows = (weeks: ReplayWeek[], kind: Yards = "receiving") =>
  weeks.map(({ week, status, player, actual }) => {
    const yards = actual.game?.[`${kind}Yards`] ?? null;
    const prior = kind === "receiving" ? player.totals.yardsPerGame : player.trends?.season[kind].yardsPerGame ?? null;
    // The API still returns an average on a bye. With no game there is nothing to compare.
    const average = yards === null ? null : prior;
    const missing = status === "BYE" ? "bye"
      : actual.status === "NOT_PLAYED_YET" ? "later"
      : actual.status === "DID_NOT_PLAY" ? "out" : "n/a";
    return { week, yards, average, missing };
  });

/** One bar per week: what happened, with a line at the average before that game. */
export default function ReplayChart({
  weeks,
  kind,
  legend,
  children,
}: {
  weeks: ReplayWeek[];
  kind?: Yards;
  /** Replaces some of the words in the key. */
  legend?: Partial<typeof words>;
  children?: React.ReactNode;
}) {
  const rows = replayRows(weeks, kind);
  const max = Math.max(1, ...rows.flatMap(({ yards, average }) => [yards ?? 0, average ?? 0]));

  return (
    <>
      <ol className={styles.replay}>
        {rows.map(({ week, yards, average, missing }) => (
          <li
            key={week}
            style={{
              "--yards": (yards ?? 0) / max,
              "--average": (average ?? 0) / max,
              "--top": Math.max(yards ?? 0, average ?? 0) / max,
            } as CSSProperties}
          >
            <span className="sr-only">
              Week {week}: {yards === null ? missing : `${yards} yards`}
              {average !== null && `, average going in ${average.toFixed(1)}`}
            </span>
            <span aria-hidden className={styles.week}>{week}</span>
            <div aria-hidden className={styles.plot}>
              {yards !== null && (
                <div className={styles.bar} data-kind={average === null ? "none" : yards >= average ? "beat" : "short"} />
              )}
              {average !== null && <div className={styles.average} />}
            </div>
            <span aria-hidden className={styles.value} data-missing={yards === null || undefined}>
              {yards ?? missing}
            </span>
          </li>
        ))}
      </ol>
      <div className={styles.legend}>
        <ul>
          {Object.entries({ ...words, ...legend }).map(([kind, text]) => <li key={kind} data-kind={kind}>{text}</li>)}
        </ul>
        {children}
      </div>
    </>
  );
}
