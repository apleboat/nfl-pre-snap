import type { CSSProperties } from "react";
import styles from "./research.module.css";

/** `value` null means the game has no number. `missing` is the text for a week without a game. `muted` grays the bar. */
export type WeekBar = { week: number; value: number | null; text?: string; missing?: string; muted?: boolean };

/** One bar per week. Its color comes from --fill, or the default green. Without a height, it comes from --height. */
export default function WeekBars({ bars, height }: { bars: WeekBar[]; height?: number }) {
  const max = Math.max(1, ...bars.map(({ value }) => value ?? 0));

  return (
    <ol
      className={styles.bars}
      data-many={bars.length > 12 || undefined}
      style={height ? { "--height": `${height}px` } as CSSProperties : undefined}
    >
      {bars.map(({ week, value, text, missing, muted }) => (
        <li key={week}>
          <span data-missing={value === null || undefined}>{missing ?? (value === null ? "n/a" : text ?? value)}</span>
          {value !== null && <div data-muted={muted} style={{ height: `max(1px, round(${value / max} * var(--height), 1px))` }} />}
          <small><span className="sr-only">Week </span>{week}</small>
        </li>
      ))}
    </ol>
  );
}
