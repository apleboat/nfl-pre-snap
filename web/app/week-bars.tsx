import styles from "./research.module.css";

/** `value` null means the game has no number. `missing` is the text for a week without a game. `muted` grays the bar. */
export type WeekBar = {
  week: number;
  value: number | null;
  text?: string;
  missing?: string;
  muted?: boolean;
  absence?: string;
};

/** One bar per week. Its color comes from --fill, or the default green. CSS sets the chart height through --height. */
export default function WeekBars({ bars, average }: { bars: WeekBar[]; average?: number | null }) {
  const max = Math.max(1, ...bars.map(({ value }) => value ?? 0));

  return (
    <ol className={styles.bars} data-many={bars.length > 12 || undefined}>
      {average != null && (
        <li
          aria-hidden
          className={styles.mean}
          style={{ bottom: `calc(19px + var(--height) * ${average / max})` }}
        />
      )}
      {bars.map(({ week, value, text, missing, muted, absence }) => (
        <li key={week}>
          <span data-missing={value === null || undefined}>
            {missing ?? (value === null ? "n/a" : (text ?? value))}
          </span>
          {absence && <span className="sr-only">Teammate {absence}</span>}
          {value !== null && (
            <div
              data-muted={muted}
              data-absent={absence === "Out" || undefined}
              style={{ height: `max(1px, round(${value / max} * var(--height), 1px))` }}
            />
          )}
          <small>
            <span className="sr-only">Week </span>
            {week}
          </small>
        </li>
      ))}
    </ol>
  );
}
