import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { weekRange } from "../matchup-chart";
import ChainCrew, { type Pose } from "./chain-crew";
import { FIRST_SIGNAL_WEEK, LAST_WEEK } from "./url-state";
import { useRun } from "./use-run";
import styles from "./week-field.module.css";

type Props = { week: number; first: number; onChange: (week: number) => void };

const weeks = Array.from({ length: LAST_WEEK }, (_, index) => index + 1);

/** Previous and next buttons, for phones and small tablets. */
export function WeekStepper({ week, first, onChange }: Props) {
  const id = useId();
  return (
    <div className={styles.box}>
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
 * The season as a football field. The first down marker stands before the chosen week, and the crew runs it to a new one.
 * A hidden range input handles the keyboard and screen readers. The field handles the pointer.
 */
export function WeekPicker({ week, first, onChange }: Props) {
  const id = useId();
  const field = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const press = useRef<{ x: number; spot: number; onMarker: boolean } | null>(null);
  const timer = useRef<{ leaving: boolean; id: ReturnType<typeof setTimeout> } | null>(null);
  const pointed = useRef(0); // The week under the mouse.
  const settled = useRef(0); // The week under the mouse at the last click or release. Pointing at it again is not a new preview.
  const [preview, setPreview] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [from, setFrom] = useState(week); // The week the chain runs back to.
  const [pressed, setPressed] = useState(false); // Hides the focus ring after a press, until a key is used.
  const [start] = useState(week);

  const run = useRun(field, preview ?? week);
  const { shown } = run;
  const previewing = preview !== null && preview !== week;

  // The marker has reached the week that was set, so the chain comes in.
  if (from !== week && shown === week && !run.running && !previewing && !dragging) setFrom(week);

  const visiting = shown !== week && shown !== from;
  const pose: Pose = run.running ? (run.stride ? "runA" : "runB") : visiting ? "plant" : "stand";

  useEffect(() => stopTimer, []);

  function stopTimer() {
    if (timer.current) clearTimeout(timer.current.id);
    timer.current = null;
  }

  function later(leaving: boolean, wait: number, then: () => void) {
    if (timer.current?.leaving === leaving) return;
    stopTimer();
    timer.current = { leaving, id: setTimeout(() => { timer.current = null; then(); }, wait) };
  }

  function set(next: number) {
    setPreview(null);
    if (next !== week) onChange(next);
  }

  /** Where the pointer is on the field: 1 is the start of Week 1, and 1.5 is the middle of it. */
  function spotAt(event: PointerEvent<HTMLElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    return 1 + ((event.clientX - left) / width) * LAST_WEEK;
  }
  const weekAt = (event: PointerEvent<HTMLElement>) => Math.min(LAST_WEEK, Math.max(1, Math.floor(spotAt(event))));

  const onGrip = (event: PointerEvent<HTMLElement>) => (event.target as HTMLElement).classList.contains(styles.grip);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    event.preventDefault(); // Keeps the text around the field from being selected.
    event.currentTarget.setPointerCapture(event.pointerId);
    input.current?.focus({ preventScroll: true });
    stopTimer();
    setPressed(true);
    press.current = { x: event.clientX, spot: spotAt(event), onMarker: onGrip(event) };
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    if (press.current) {
      if (!dragging && Math.abs(event.clientX - press.current.x) <= 4) return;
      if (!dragging) run.grab(press.current.spot, first, press.current.onMarker);
      setDragging(true);
      run.drag(spotAt(event));
      return;
    }
    if (event.pointerType === "touch") return;
    // The marker's target sticks out above the field. Pointing at it is not pointing at a week.
    if (event.clientY < event.currentTarget.getBoundingClientRect().top) return leave();
    if (timer.current?.leaving) stopTimer();
    // Resting on the marker holds it still, or it would run from the mouse that wants to pick it up.
    if (onGrip(event) && !run.running) return;

    const next = weekAt(event);
    if (next === pointed.current) return;
    pointed.current = next;
    if (next === settled.current) return;
    settled.current = 0;
    if (preview !== null) point(next);
    // The short wait keeps a mouse that is only passing through from starting a run.
    else later(false, 80, () => point(pointed.current));
  }

  // Locked weeks can't be previewed, so the marker goes back.
  const point = (next: number) => setPreview(next < first ? week : next);

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    if (!press.current) return;
    const { onMarker } = press.current;
    press.current = null;
    const under = weekAt(event);
    pointed.current = settled.current = event.pointerType === "touch" ? 0 : under;
    if (dragging) {
      run.drag(spotAt(event));
      setDragging(false);
      set(run.release());
    } else if (onMarker) {
      set(preview ?? week);
    } else if (under >= first) {
      set(under);
    }
  }

  function leave() {
    if (press.current) return;
    // Slipping off the edge for a moment shouldn't send the crew back.
    later(true, 150, () => {
      pointed.current = settled.current = 0;
      setPreview(null);
    });
  }

  function onPointerCancel() {
    press.current = null;
    if (dragging) {
      run.release();
      run.runTo(week);
    }
    setDragging(false);
    setPreview(null);
  }

  return (
    <>
      <div className={styles.text}>
        <p>{previewing && !dragging && shown !== week ? `Click to set Week ${shown}` : `Before Week ${shown}`}</p>
        <p id={id}>
          {shown === 1 ? "No games come before Week 1." : `Uses ${weekRange(1, shown - 1)}. Later weeks stay out.`}
        </p>
      </div>
      <div
        ref={field}
        className={styles.field}
        data-pressed={pressed || undefined}
        data-dragging={dragging || undefined}
        // --at is only the starting point. use-run.ts writes it from then on.
        style={{ "--at": start, "--from": from } as CSSProperties}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={leave}
        onPointerCancel={onPointerCancel}
      >
        <input
          ref={input}
          type="range" min={first} max={LAST_WEEK} value={week}
          aria-label="Week" aria-valuetext={`Before Week ${week}`} aria-describedby={id}
          onChange={(event) => set(Number(event.target.value))}
          onKeyDown={() => setPressed(false)}
          onBlur={() => setPressed(false)}
        />
        <Weeks target={shown} from={from} first={first} />
        <span aria-hidden className={styles.old} />
        <span aria-hidden className={styles.line} />
        <span aria-hidden className={styles.chain} />
        <span aria-hidden className={styles.crew} data-pose={pose} data-left={run.left || undefined}>
          <ChainCrew pose={pose} />
          <span className={styles.grip} />
        </span>
      </div>
      {first === FIRST_SIGNAL_WEEK && (
        <p className={styles.hint}>
          Weeks 1 to {first - 1} are locked. Signals start at Week {first}, once there are enough games to compare the last 3 with earlier ones.
        </p>
      )}
    </>
  );
}

/** Fills the week buttons' place in Replay, which covers the whole season. */
export function EveryWeekBox() {
  return (
    <div className={styles.box}>
      <span>Week</span>
      <p className={styles.stepper}>Every week</p>
    </div>
  );
}

/** Replay runs once for every week, so there is nothing to pick. */
export function EveryWeek() {
  return (
    <>
      <div className={styles.text}>
        <p>Every week</p>
        <p>Each one uses only the games before it.</p>
      </div>
      <div className={styles.field} data-always>
        <Weeks target={LAST_WEEK + 1} from={LAST_WEEK + 1} first={1} />
      </div>
    </>
  );
}

/** One stripe a week. Faded stripes are the weeks that would change. The text above says the same, so screen readers skip it. */
function Weeks({ target, from, first }: { target: number; from: number; first: number }) {
  const start = Math.min(target, from);
  const end = Math.max(target, from);
  return (
    <div aria-hidden className={styles.weeks}>
      {weeks.map((each) => (
        <span
          key={each}
          data-state={each >= start && each < end ? "change" : each < target ? "used" : undefined}
          data-painted={each < target || undefined}
          data-target={each === target || undefined}
          data-locked={each < first || undefined}
          // Phones only have room for the first, the last and the chosen week.
          data-minor={(each !== target && each !== 1 && !(each === LAST_WEEK && target !== LAST_WEEK - 1)) || undefined}
        >
          {each}
        </span>
      ))}
    </div>
  );
}
