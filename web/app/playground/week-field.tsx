import { useId } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeftRight } from "lucide-react";
import { weekRange } from "../matchup-chart";
import styles from "./playground.module.css";
import { FIRST_SIGNAL_WEEK, LAST_WEEK } from "./url-state";

const weeks = Array.from({ length: LAST_WEEK }, (_, index) => index + 1);

/** The phone's week picker. Wider screens use the strip below instead. */
export function WeekStepper({ week, first, onChange }: { week: number; first: number; onChange: (week: number) => void }) {
  const id = useId();
  return (
    <div className={styles.week}>
      <span id={id}>Week</span>
      <div role="group" aria-labelledby={id} className={styles.stepper}>
        <button type="button" aria-label="Previous week" disabled={week <= first} onClick={() => onChange(week - 1)}>
          <ChevronLeft aria-hidden size={18} />
        </button>
        <span aria-live="polite">{week}</span>
        <button type="button" aria-label="Next week" disabled={week >= LAST_WEEK} onClick={() => onChange(week + 1)}>
          <ChevronRight aria-hidden size={18} />
        </button>
      </div>
    </div>
  );
}

/**
 * The season as a strip of field. Weeks before the green line count, later ones stay dark.
 * The weeks are radio buttons, so the browser handles the arrow keys and skips locked weeks.
 */
export function WeekStrip({ week, first, onChange }: { week: number; first: number; onChange: (week: number) => void }) {
  const id = useId();
  return (
    <div className={styles.season}>
      <p className={styles.seasonText}>
        <span>Before Week {week} <small>Click a week or drag the line</small></span>
        <span id={id}>
          {week === 1 ? "No games come before Week 1." : `Uses ${weekRange(1, week - 1)}. Later weeks stay out.`}
        </span>
      </p>
      <div role="radiogroup" aria-label="Week" aria-describedby={id} className={styles.strip} data-pick>
        {weeks.map((each) => (
          <label
            key={each}
            data-state={each < week ? "used" : each === week ? "next" : undefined}
            // Holding the button down while moving across the weeks drags the line along.
            onPointerEnter={(event) => { if (event.buttons === 1 && each >= first) onChange(each); }}
          >
            <input
              type="radio" name={id} aria-label={`Week ${each}`}
              checked={each === week} disabled={each < first} onChange={() => onChange(each)}
            />
            <span aria-hidden>{each}</span>
            {each === week && <span className={styles.handle}><ChevronsLeftRight aria-hidden size={16} strokeWidth={2.25} /></span>}
          </label>
        ))}
      </div>
      <Readout week={week} />
      {first === FIRST_SIGNAL_WEEK && (
        <p className={styles.hint}>
          Weeks 1 to {first - 1} are locked. Signals start at Week {first}, once there are enough games to compare the last 3 with earlier ones.
        </p>
      )}
    </div>
  );
}

/** Replay runs once for every week, so there is nothing to pick. */
export function EveryWeek() {
  return (
    <div className={styles.season}>
      <p className={styles.seasonText}>
        <span>Weeks</span>
        <span>Every week, each using only the games before it</span>
      </p>
      <Readout week={LAST_WEEK + 1} always />
    </div>
  );
}

/** The strip without buttons. The text next to it says the same thing, so screen readers skip it. */
function Readout({ week, always }: { week: number; always?: boolean }) {
  return (
    <div aria-hidden className={styles.strip} data-always={always}>
      {weeks.map((each) => (
        <span key={each} data-state={each < week ? "used" : each === week ? "next" : undefined}><span>{each}</span></span>
      ))}
    </div>
  );
}
