import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { weekRange } from "../matchup-chart";
import ChainCrew, { type Pose } from "./chain-crew";
import { LAST_WEEK } from "./url-state";
import { useRun } from "./use-run";
import styles from "./week-field.module.css";

type Props = { week: number; first: number; onChange: (week: number) => void };

const weeks = Array.from({ length: LAST_WEEK }, (_, index) => index + 1);

/** Set once the visitor has moved the week, so the hint never comes back. */
const MOVED = "presnap:week-moved";
let introduced = false; // The crew only shows the way once per page load.

/** The week arrows beside Season. `shown` follows the sign, while the buttons work from the week that's set. */
export function WeekControl({ week, shown, first, onChange }: Props & { shown: number }) {
  const id = useId();
  return (
    <div className={styles.box}>
      <span className="sr-only" id={id}>Week</span>
      <div role="group" aria-labelledby={id} className={styles.stepper}>
        <button type="button" aria-label="Previous week" disabled={week <= first} onClick={() => onChange(week - 1)}>
          <ChevronLeft aria-hidden size={16} /><span>Previous<span> week</span></span>
        </button>
        <b aria-hidden>Week {shown}</b>
        <span className="sr-only" aria-live="polite">Week {week}</span>
        <button type="button" aria-label="Next week" disabled={week >= LAST_WEEK} onClick={() => onChange(week + 1)}>
          <span>Next<span> week</span></span><ChevronRight aria-hidden size={16} />
        </button>
      </div>
    </div>
  );
}

const chevrons = {
  [-1]: "M3 0h1v1h-1ZM2 1h2v1h-2ZM1 2h2v1h-2ZM0 3h2v1h-2ZM1 4h2v1h-2ZM2 5h2v1h-2ZM3 6h1v1h-1Z",
  1: "M0 0h1v1h-1ZM0 1h2v1h-2ZM1 2h2v1h-2ZM2 3h2v1h-2ZM1 4h2v1h-2ZM0 5h2v1h-2ZM0 6h1v1h-1Z",
};

function Chevron({ by }: { by: -1 | 1 }) {
  return <svg aria-hidden viewBox="0 0 4 7" shapeRendering="crispEdges"><path d={chevrons[by]} /></svg>;
}

/**
 * The season as a football field, with the chosen week on a sign. The sign, the field and the Week control all set the
 * same week. `children` places the Week control among the other choices.
 *
 * A hidden range input handles the keyboard and screen readers. The field handles the pointer.
 */
export function WeekPicker({ week, first, onChange, children }: Props & { children: (control: ReactNode) => ReactNode }) {
  const id = useId();
  const field = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const press = useRef<{ x: number; spot: number; onSign: boolean; by: number } | null>(null);
  const timer = useRef<{ leaving: boolean; id: ReturnType<typeof setTimeout> } | null>(null);
  const pointed = useRef(0); // The week under the mouse.
  const settled = useRef(0); // The week under the mouse at the last click or release. Pointing at it again is not a new preview.
  const [preview, setPreview] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [from, setFrom] = useState(week); // The week the chain runs back to.
  const [pressed, setPressed] = useState(false); // Hides the focus ring after a press, until a key is used.
  const [start] = useState(week);
  const { hint, step, stopIntro, endHint } = useHint();

  const goal = preview ?? (step ? (week > first ? week - 1 : week + 1) : week);
  const run = useRun(field, goal);
  const { shown } = run;

  // The sign has reached the week that was set, so the chain comes in.
  if (from !== week && shown === week && !run.running && goal === week && !dragging) setFrom(week);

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
    stopIntro();
    if (next === week) return;
    endHint();
    onChange(next);
  }

  /** Where the pointer is on the field: 1 is the start of Week 1, and 1.5 is the middle of it. */
  function spotAt(event: PointerEvent<HTMLElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    return 1 + ((event.clientX - left) / width) * LAST_WEEK;
  }
  const clamp = (value: number, least = 1) => Math.min(LAST_WEEK, Math.max(least, value));
  const weekAt = (event: PointerEvent<HTMLElement>) => clamp(Math.floor(spotAt(event)));
  const onSign = (event: PointerEvent<HTMLElement>) => (event.target as Element).closest(`.${styles.sign}`) !== null;

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    event.preventDefault(); // Keeps the text around the field from being selected.
    event.currentTarget.setPointerCapture(event.pointerId);
    input.current?.focus({ preventScroll: true });
    stopTimer();
    stopIntro();
    setPressed(true);
    const arrow = (event.target as Element).closest<HTMLElement>("[data-by]");
    press.current = { x: event.clientX, spot: spotAt(event), onSign: onSign(event), by: Number(arrow?.dataset.by ?? 0) };
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    if (press.current) {
      if (!dragging && Math.abs(event.clientX - press.current.x) <= 4) return;
      if (!dragging) run.grab(press.current.spot, first, press.current.onSign);
      setDragging(true);
      run.drag(spotAt(event));
      return;
    }
    if (event.pointerType === "touch") return;
    stopIntro();
    // Pointing at the sign is not pointing at a week, so the sign stays put to be picked up.
    if (onSign(event)) {
      stopTimer();
      pointed.current = 0;
      return;
    }
    if (timer.current?.leaving) stopTimer();

    const next = weekAt(event);
    if (next === pointed.current) return;
    pointed.current = next;
    if (next === settled.current) return;
    settled.current = 0;
    if (preview !== null) point(next);
    // The short wait keeps a mouse that is only passing through from starting a run.
    else later(false, 80, () => point(pointed.current));
  }

  // Locked weeks can't be previewed, so the sign goes back.
  const point = (next: number) => setPreview(next < first ? week : next);

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    if (!press.current) return;
    const { onSign, by } = press.current;
    press.current = null;
    const under = weekAt(event);
    pointed.current = settled.current = event.pointerType === "touch" ? 0 : under;
    if (dragging) {
      run.drag(spotAt(event));
      setDragging(false);
      set(run.release());
    } else if (onSign) {
      set(clamp((preview ?? week) + by, first));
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

  const uses = shown === 1 ? "No games come before Week 1." : `Uses ${weekRange(1, shown - 1)}.`;
  const change = shown < from ? `Drops ${weekRange(shown, from - 1)}.` : `Adds ${weekRange(from, shown - 1)}.`;
  const moving = run.running && !dragging;

  return (
    <>
      {children(<WeekControl week={week} shown={shown} first={first} onChange={set} />)}
      <div className="sr-only">
        <p id={id}>{shown !== from ? `${change} ${uses}` : shown === 1 ? uses : `${uses} Later weeks stay out.`}</p>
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
        <Weeks
          target={shown} from={from} first={first}
          goal={moving ? goal : shown}
          width={run.running ? 0 : run.width}
          left={run.left}
        />
        <span aria-hidden className={styles.old} />
        <span aria-hidden className={styles.line} />
        <span aria-hidden className={styles.chain} />
        <span aria-hidden className={styles.crew} data-left={run.left || undefined}>
          {run.copies > 1 && <span className={styles.copy} data-far><ChainCrew pose={run.stride ? "runA" : "runB"} /></span>}
          {run.copies > 0 && <span className={styles.copy}><ChainCrew pose={run.stride ? "runB" : "runA"} /></span>}
          <ChainCrew pose={pose} />
        </span>
        <span aria-hidden className={styles.sign} data-lean={moving ? (run.left ? "right" : "left") : undefined}>
          <span data-by={-1} data-dim={shown <= first || shown > from || undefined}><Chevron by={-1} /></span>
          Week {shown}
          <span data-by={1} data-dim={shown >= LAST_WEEK || shown < from || undefined}><Chevron by={1} /></span>
          {hint && (
            <span className={styles.bubble} data-side={run.width > 0 && !roomRight(shown, run.width) ? "left" : undefined}>
              Drag to change the week
            </span>
          )}
        </span>
      </div>
    </>
  );
}

/** Whether the first visit bubble fits to the right of the sign. */
const roomRight = (week: number, width: number) => ((week - 1) / LAST_WEEK) * width + 54 + 12 + 190 < width + 24;

/** The first visit: a bubble by the sign, and one step back and forth by the crew. Both end when the week is moved. */
function useHint() {
  const [hint, setHint] = useState(false);
  const [step, setStep] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    // Storage can be blocked. Then the hint shows on every visit.
    try { if (localStorage.getItem(MOVED)) return; } catch {}
    setHint(true);
    if (introduced || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    timers.current = [
      setTimeout(() => { introduced = true; setStep(true); }, 1000),
      setTimeout(() => setStep(false), 1700),
    ];
    return () => timers.current.forEach(clearTimeout);
  }, []);

  return {
    hint, step,
    stopIntro() {
      timers.current.forEach(clearTimeout);
      setStep(false);
    },
    endHint() {
      setHint(false);
      try { localStorage.setItem(MOVED, "1"); } catch {}
    },
  };
}

export function EveryWeek() {
  return <div className={styles.season}>{weeks.map(week => <span key={week}>{week}</span>)}</div>;
}

type WeeksProps = {
  target: number;
  from: number;
  first: number;
  goal?: number; // Where the crew is running to
  width?: number; // Of the field in pixels, or 0 to leave out the painted words
  left?: boolean; // The crew stands to the right of the sign, facing left
};

/** One stripe a week. Added and dropped weeks are the ones between the sign and the week it came from. */
function Weeks({ target, from, first, goal = target, width = 0, left }: WeeksProps) {
  const spot = (week: number) => ((week - 1) / LAST_WEEK) * width;
  const used = spot(target) - (left ? 30 : 84);
  const unused = spot(target) + (left ? 84 : 30);
  const words = [
    { text: target === 2 ? "1 week used" : `${target - 1} weeks used`, room: used, least: 156, middle: used / 2, half: 74 },
    { text: "Not used", room: width - unused, least: 118, middle: (unused + width) / 2, half: 48 },
  ].filter(({ room, least }) => room > least);

  return (
    <div aria-hidden className={styles.weeks}>
      {weeks.map((week) => {
        const far = Math.abs(week - target);
        const ahead = goal < target ? week >= goal && week < target : week >= target && week < goal;
        return (
          <span
            key={week}
            data-state={week < target ? (week >= from ? "added" : "used") : week < from ? "dropped" : undefined}
            data-target={far === 0 || undefined}
            data-near={(far === 1 && target <= LAST_WEEK) || undefined}
            // Phones only have room for the chosen week, and the first and last when they are not beside it.
            data-minor={(far > 0 && ((week > 1 && week < LAST_WEEK) || (far <= 2 && target <= LAST_WEEK))) || undefined}
            data-locked={week < first || undefined}
            // Yard lines stop for the painted words.
            data-split={words.some(({ middle, half }) => Math.abs(middle - spot(week)) < half) || undefined}
          >
            {ahead && (
              <svg data-left={goal < target || undefined} viewBox="0 0 5 7" shapeRendering="crispEdges">
                <path d="M0 0h2v1h-2ZM1 1h2v1h-2ZM2 2h2v1h-2ZM3 3h2v1h-2ZM2 4h2v1h-2ZM1 5h2v1h-2ZM0 6h2v1h-2Z" />
              </svg>
            )}
            {week}
          </span>
        );
      })}
      {words.map(({ text, middle }) => (
        <p key={text} data-unused={middle > spot(target) || undefined} style={{ left: middle }}>{text}</p>
      ))}
    </div>
  );
}
