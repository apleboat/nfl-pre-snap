import type { SignalPage, Stats } from "./api-types";
import styles from "./research.module.css";

/** The players whose targets rose most, biggest jump first. */
export const risingTargets = (data: SignalPage) =>
  data.items
    .flatMap((player) => player.signals
      .filter((signal) => signal.metric === "targets" && signal.direction === "up")
      .map((signal) => ({ player, signal })))
    .sort((a, b) => b.signal.change - a.signal.change)
    .slice(0, 3);

export function SignalsResult({ data }: { data: SignalPage }) {
  const top = risingTargets(data);
  if (!top.length) {
    return (
      <div className={styles.result}>
        <h3>{data.total ? "No jumps in targets" : "No signals for this week"}</h3>
        <p>{data.total ? "None of these players had a big rise in targets." : `${data.status} Pick a later week and run it again.`}</p>
      </div>
    );
  }
  const max = Math.max(...top.map(({ signal }) => signal.recentAverage)) * 1.05;

  return (
    <div className={styles.result}>
      <h3>Biggest jumps in targets</h3>
      <p>
        Last 3 games against earlier games
        {data.items.length < data.total && `, from the top ${data.items.length} of ${data.total} players`}
      </p>
      <ol className={styles.jumps}>
        {top.map(({ player, signal }) => (
          <li key={player.playerId}>
            <span>{player.playerName}, {player.team}</span>
            <span>{signal.earlierAverage.toFixed(1)} to <b>{signal.recentAverage.toFixed(1)}</b></span>
            <div aria-hidden>
              <i style={{ width: `${(signal.earlierAverage / max) * 100}%` }} />
              <i style={{ width: `${((signal.recentAverage - signal.earlierAverage) / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function verdict(up: boolean, earlier: number, recent: number, value: number) {
  const held = up ? value > earlier : value < earlier;
  if (!held) return "The change didn’t hold";
  return (up ? value < recent : value > recent) ? "Right direction, smaller size" : "Right direction, full size";
}

const compare = (value: number, average: number) =>
  value > average ? "more than" : value < average ? "fewer than" : "the same as";

export function StatsResult({ data }: { data: Stats }) {
  const { actual, playerName } = data;
  const signal = data.signals.find(({ metric }) => metric === "targets");
  const targets = actual.comparisons.targets;
  const value = targets?.value ?? null;
  const earlier = signal?.earlierAverage ?? targets?.season.average ?? null;
  const recent = signal?.recentAverage ?? targets?.last3.average ?? null;
  const rows = [
    { label: signal ? "Earlier average" : "Season average", amount: earlier, text: earlier?.toFixed(1), kind: "short" },
    { label: "Last 3 games", amount: recent, text: recent?.toFixed(1), kind: "beat" },
    { label: "What happened", amount: value, text: value?.toFixed(0), kind: "actual" },
  ];
  const max = Math.max(1, ...rows.map(({ amount }) => amount ?? 0)) * 1.05;
  const title = value === null ? "No result to check"
    : !signal ? "No role change to check"
    : verdict(signal.direction === "up", signal.earlierAverage, signal.recentAverage, value);

  return (
    <div className={styles.result}>
      <h3>{title}</h3>
      <p>{playerName}’s targets in Week {actual.week}</p>
      <dl className={styles.checks}>
        {rows.map(({ label, amount, text, kind }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <div aria-hidden data-kind={kind} style={{ width: `${((amount ?? 0) / max) * 100}%` }} />
              <span>{text ?? "none"}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p>
        {value === null || earlier === null || recent === null
          ? value === null ? actual.message : "There aren’t enough earlier games to compare with."
          : `That’s ${compare(value, earlier)} the ${signal ? "earlier" : "season"} average, ${
              (value > earlier) === (value > recent) ? "and" : "but"} ${compare(value, recent)} the last three games.`}
      </p>
    </div>
  );
}

