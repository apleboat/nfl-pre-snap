"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { city } from "./teams";
import styles from "./research.module.css";

/** What a color means. Without one, a bar uses --fill (the team's color) or the default green. */
type Tone = "average" | "below" | "early" | "muted" | "absent";

/** The word above the baseline, and the longer one in the details. */
const missingWords = {
  bye: ["bye", "Bye"],
  out: ["out", "Did not play"],
  later: ["later", "Not played yet"],
  none: ["n/a", "No game"],
  unknown: ["n/a", "No data"],
};

/** `value` null means the game has no number. `missing` says why. `average` is the one before that game. */
export type WeekBar = {
  week: number;
  value: number | null;
  average?: number | null;
  missing?: keyof typeof missingWords;
  tone?: Tone;
  opponent?: string;
  note?: string;
};

export type KeyItem = [text: string, tone?: Tone];

export function Key({ items }: { items: KeyItem[] }) {
  return (
    <ul className={styles.key}>
      {items.map(([text, tone]) => <li key={text} data-tone={tone}>{text}</li>)}
    </ul>
  );
}

const amount = (value: number, unit: string) =>
  value + (value === 1 ? unit.replace("carries", "carry").replace(/s$/, "") : unit);

/**
 * One column per week, with the average as a soft block behind the bar. CSS sets the size through --height.
 * Late in the season a narrow chart hides its numbers, and picking a week shows its details in a line above.
 */
export default function WeekBars({
  bars,
  average,
  unit = " yards",
  season,
  rows,
  card,
}: {
  bars: WeekBar[];
  /** One average for every week. */
  average?: number | null;
  /** The text right after a number, with its space. */
  unit?: string;
  /** Compares each week with its own average, and shows a week's details at every width. */
  season?: boolean;
  /** Turns the columns into rows on phones. */
  rows?: boolean;
  /** Shows the picked week in a card in a narrow chart too, instead of a line above it. */
  card?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [index, setIndex] = useState(() => Math.max(0, bars.findLastIndex(({ value }) => value !== null)));
  const [side, setSide] = useState<"left" | "right" | null>(null);
  const open = side !== null;

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof globalThis.KeyboardEvent ? event.key === "Escape" : !root.current?.contains(event.target as Node))
        setSide(null);
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
    };
  }, [open]);

  if (!bars.length) return null;

  const tight = bars.length > 12 && !rows;
  const interactive = season || tight;
  const max = Math.max(1, average ?? 0, ...bars.flatMap((bar) => [bar.value ?? 0, bar.average ?? 0]));
  const share = (value: number) => Math.max(0, value) / max;
  const picked = Math.min(index, bars.length - 1);

  const describe = ({ week, value, average, missing = "unknown", opponent, note }: WeekBar) => ({
    title: `Week ${week}${opponent ? ` vs. ${city(opponent)}` : ""}${note ? `, ${note}` : ""}`,
    result: value === null ? missingWords[missing][1] : amount(value, unit),
    before: !season || value === null ? "" : average == null ? "No average yet" : `${average.toFixed(1)} average before`,
  });
  const sentence = (bar: WeekBar) => {
    const { title, result, before } = describe(bar);
    return `${title}: ${result}${before && `, ${before}`}`;
  };

  function pick(next: number) {
    const column = list.current?.children[next] as HTMLElement | undefined;
    if (!column) return;
    setIndex(next);
    // The card goes on the right of its week when it fits there. Its width is --card in the CSS.
    setSide(column.offsetLeft + column.offsetWidth + (card ? 162 : 200) <= list.current!.offsetWidth ? "right" : "left");
  }

  function move(event: KeyboardEvent) {
    const next = { ArrowLeft: picked - 1, ArrowRight: picked + 1, Home: 0, End: bars.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    pick(Math.min(bars.length - 1, Math.max(0, next)));
  }

  const { title, result, before } = describe(bars[picked]);
  const mark = bars[picked].average != null && <i />;

  return (
    <div
      ref={root}
      className={styles.weeks}
      data-blocks={season || average != null || undefined}
      data-season={season}
      data-tight={tight || undefined}
      data-rows={rows}
      data-card={card || undefined}
      data-open={open || undefined}
      style={{ "--count": bars.length, "--index": picked } as CSSProperties}
    >
      {tight && !card && (
        <div aria-hidden className={styles.readout}>
          <p><strong>{result}</strong>{title}</p>
          {before && <span>{mark}{before}</span>}
        </div>
      )}
      <div className={styles.chartArea}>
        <ol ref={list} className={styles.bars} onPointerLeave={(event) => event.pointerType === "mouse" && setSide(null)}>
          {bars.map((bar, position) => {
            const { week, value, tone, missing = "unknown" } = bar;
            const line = value === null ? null : (bar.average ?? average ?? null);
            return (
              <li
                key={week}
                data-picked={(interactive && position === picked) || undefined}
                onPointerEnter={interactive ? (event) => event.pointerType === "mouse" && pick(position) : undefined}
                onClick={interactive ? () => pick(position) : undefined}
                style={{ "--value": share(value ?? 0), "--average": share(line ?? 0) } as CSSProperties}
              >
                <span className="sr-only">{sentence(bar)}</span>
                <div aria-hidden>
                  {line !== null && <i />}
                  {value !== null && <b data-tone={tone} />}
                </div>
                <span aria-hidden data-missing={value === null || undefined}>{value ?? missingWords[missing][0]}</span>
                <small aria-hidden>{week}</small>
              </li>
            );
          })}
        </ol>
        {interactive && (
          <div
            role="slider"
            tabIndex={0}
            className={styles.picker}
            aria-label="Week"
            aria-valuemin={bars[0].week}
            aria-valuemax={bars[bars.length - 1].week}
            aria-valuenow={bars[picked].week}
            aria-valuetext={sentence(bars[picked])}
            onKeyDown={move}
            onFocus={(event) => event.currentTarget.matches(":focus-visible") && pick(picked)}
            onBlur={() => setSide(null)}
          />
        )}
        {(season || (card && tight)) && open && (
          <div aria-hidden className={styles.details} data-side={side} data-half={picked < bars.length / 2 ? "first" : "last"}>
            {title}
            <strong>{result}</strong>
            {before && <span>{mark}{before}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
