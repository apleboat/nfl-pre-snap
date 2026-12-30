import { useEffect, useRef, useState, type RefObject } from "react";
import { LAST_WEEK } from "./url-state";

const STIFFNESS = 24; // Per second. A run settles in about a quarter of a second.
const STILL = 120; // Milliseconds without moving before the crew stops running.
const reducedMotion = "(prefers-reduced-motion: reduce)";

const clamp = (week: number, first = 1) => Math.min(LAST_WEEK, Math.max(first, week));

/**
 * Moves the marker toward a week with a spring that never bounces. The spring keeps its speed when the goal changes,
 * so a new week mid-run bends the run instead of restarting it. While dragging, the marker is locked to the pointer.
 *
 * The position goes straight to the element as --at. React only hears about a new week, pose or direction.
 */
export function useRun(field: RefObject<HTMLElement | null>, goal: number, current?: number) {
  const [view, setView] = useState({ shown: goal, running: false, stride: false, left: goal < 3, copies: 0, width: 0 });
  const [motion] = useState(() => createMotion(goal, setView));

  useEffect(() => motion.attach(field.current!), [motion, field]);
  useEffect(() => motion.runTo(goal), [motion, goal]);
  useEffect(() => motion.playing(current), [motion, current]);

  return { ...view, grab: motion.grab, drag: motion.drag, release: motion.release, runTo: motion.runTo };
}

/** `copies` is how many faded crews fit on the ground the crew has already run. `width` is the field's, in pixels. */
type View = { shown: number; running: boolean; stride: boolean; left: boolean; copies: number; width: number };

function createMotion(start: number, onView: (view: View) => void) {
  let field: HTMLElement | null = null;
  let frame = 0;
  let last = 0;
  let at = start;
  let speed = 0; // Weeks per second
  let goal = start;
  let current: number | undefined; // The week being played now, where the other end of the chain stays
  let held: { pointer: number; offset: number; keep: boolean; first: number } | null = null;

  let view: View = { shown: start, running: false, stride: false, left: start < 3, copies: 0, width: 0 };
  let rested = start; // Where the crew last stood still
  let moved = { at: start, time: 0 }; // The last real movement
  let stride = { distance: 0, time: 0 };
  let turn = { from: start, time: 0 }; // The furthest point in the direction the crew faces
  let runStart = start; // Where this run, or the last turn in it, began

  function show(next: Partial<View>) {
    if (Object.entries(next).every(([key, value]) => view[key as keyof View] === value)) return;
    view = { ...view, ...next };
    onView(view);
  }

  /**
   * Whether the crew fits between the pole and the edge of the card on the side they would stand. During a season the
   * right side also needs a chain long enough to stand on, unless the left side has no room at all.
   */
  function fits(left: boolean) {
    const pixel = parseFloat(getComputedStyle(field!).getPropertyValue("--s"));
    const room = (weeks: number, pixels: number) => (weeks / LAST_WEEK) * field!.clientWidth >= pixels * pixel;
    if (!left) return room(at - 1, 31);
    const spot = held ? at : goal;
    return room(LAST_WEEK + 1 - at, 31) && (!current || !room(spot - 1, 31) || room(current - spot, 26));
  }

  function wake() {
    if (frame || !field) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  }

  function step(now: number) {
    const seconds = Math.min(Math.max(0, now - last), 64) / 1000;
    last = Math.max(now, last);
    const before = at;
    const still = matchMedia(reducedMotion).matches;
    const decay = still ? 0 : Math.exp(-STIFFNESS * seconds);

    if (held) {
      // A press away from the marker closes the gap first, then stays locked.
      if (!held.keep) held.offset = Math.abs(held.offset) < 0.01 ? 0 : held.offset * decay;
      at = clamp(held.pointer + held.offset, held.first);
      speed = 0;
    } else {
      // The exact solution of a critically damped spring, so the frame rate doesn't change the motion.
      const gap = at - goal;
      const pull = speed + STIFFNESS * gap;
      at = clamp(goal + (gap + pull * seconds) * decay);
      speed = (speed - STIFFNESS * pull * seconds) * decay;
      if (still || (Math.abs(at - goal) < 0.005 && Math.abs(speed) < 0.1)) {
        at = goal;
        speed = 0;
      }
    }
    field!.style.setProperty("--at", String(at));

    if (Math.abs(at - moved.at) > 0.05) moved = { at, time: now };
    const resting = still || now - moved.time >= STILL;
    if (resting) rested = runStart = at;
    const running = !resting && (view.running || Math.abs(at - rested) > 0.2);

    // Steps follow the distance covered, but no faster than the eye can read.
    stride.distance += (Math.abs(at - before) / LAST_WEEK) * field!.clientWidth;
    const swap = running && stride.distance >= 30 && now - stride.time >= 50;
    if (swap) stride = { distance: 0, time: now };

    // Turning moves the body to the other side of the pole, so a small step back doesn't count.
    let { left } = view;
    if (left ? at < turn.from : at > turn.from) turn.from = at;
    const back = Math.abs(at - turn.from) >= 0.5 && now - turn.time >= 150;
    if ((back && fits(!left)) || (resting && !fits(left) && fits(!left))) {
      left = !left;
      turn = { from: at, time: now };
      runStart = at;
    }

    const covered = running ? (Math.abs(at - runStart) / LAST_WEEK) * field!.clientWidth : 0;
    const copies = covered > 108 ? 2 : covered > 69 ? 1 : 0;

    show({ shown: Math.round(at), running, stride: view.stride !== swap, left, copies });
    frame = held || at !== goal || running ? requestAnimationFrame(step) : 0;
  }

  return {
    attach(element: HTMLElement) {
      field = element;
      const resize = new ResizeObserver(() => {
        show({ width: element.clientWidth });
        wake(); // A narrow field may leave no room on the crew's side.
      });
      resize.observe(element);
      return () => {
        resize.disconnect();
        cancelAnimationFrame(frame);
        frame = 0;
        field = null;
      };
    },
    runTo(week: number) {
      goal = week;
      wake();
    },
    /** Sets the week being played now. A crew that starts at an earlier week stands on the chain. */
    playing(week?: number) {
      current = week;
      if (week && !held && at === goal && at < week && fits(true)) {
        turn = { from: at, time: 0 };
        show({ left: true });
      }
      wake();
    },
    /** Starts a drag. The marker keeps its distance to the pointer if that's where it was picked up. */
    grab(pointer: number, first: number, onMarker: boolean) {
      held = { pointer, offset: at - pointer, keep: onMarker, first };
      wake();
    },
    drag(pointer: number) {
      if (held) held.pointer = pointer;
    },
    /** Ends a drag and springs to the nearest week, which it returns. */
    release() {
      if (held) goal = Math.round(clamp(held.pointer + (held.keep ? held.offset : 0), held.first));
      held = null;
      wake();
      return goal;
    },
  };
}
