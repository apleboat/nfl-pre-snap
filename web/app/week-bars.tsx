import styles from "./research.module.css";

/** `value` null means the game has no number. `missing` is the text for a week without a game. */
export type WeekBar = { week: number; value: number | null; text?: string; missing?: string };

/** One bar per week. Its color comes from --fill, or the default green. */
export default function WeekBars({ bars, height }: { bars: WeekBar[]; height: number }) {
  const max = Math.max(1, ...bars.map(({ value }) => value ?? 0));

  return (
    <ol className={styles.bars} data-many={bars.length > 10 || undefined}>
      {bars.map(({ week, value, text, missing }) => (
        <li key={week}>
          <span data-missing={value === null || undefined}>{missing ?? (value === null ? "n/a" : text ?? value)}</span>
          {value !== null && <div style={{ height: Math.max(1, Math.round((value / max) * height)) }} />}
          <small><span className="sr-only">Week </span>{week}</small>
        </li>
      ))}
    </ol>
  );
}
