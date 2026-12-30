import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import Dropdown from "../dropdown";
import menu from "../dropdown.module.css";
import { features } from "../site-links";
import TeamHelmet from "../team-helmet";
import { docs } from "./code-panel";
import styles from "./phone-controls.module.css";
import PlayerPicker, { lastName, teamName, type Player } from "./player-picker";
import { useRoster } from "./team-list";
import { firstWeek, LAST_WEEK, type Choice, type Feature } from "./url-state";
import { WeekPicker } from "./week-field";

/** A panel under a field. It closes on Escape, on a press outside, and when the focus moves outside. */
function usePopup() {
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const leave = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", leave);
    document.addEventListener("focusin", leave);
    return () => {
      document.removeEventListener("pointerdown", leave);
      document.removeEventListener("focusin", leave);
    };
  }, [open]);

  function onKeyDown(event: KeyboardEvent) {
    // The search closes its own list first.
    if (event.key !== "Escape" || !open || event.defaultPrevented) return;
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  }
  return { root, button, open, setOpen, onKeyDown };
}

function PlayerField({ choice, current, recent, onPick }: {
  choice: Choice;
  current?: Player;
  recent: Player[];
  onPick: (player: Player) => void;
}) {
  const { players, selected } = useRoster(choice, current);
  const { root, button, open, setOpen, onKeyDown } = usePopup();
  const absence = choice.feature === "absence";

  function pick(player: Player) {
    if (player.playerId !== choice.player) onPick(player);
    setOpen(false);
    // On a touch screen the search has already let go of the focus, which closes the keyboard.
    if (!matchMedia("(pointer: coarse)").matches) button.current?.focus({ preventScroll: true });
  }

  /** The list needs the room above the keyboard, so the controls move to the top of the screen. */
  function makeRoom() {
    const page = root.current!.closest("section")!.parentElement!;
    window.scrollBy(0, Math.max(0, page.getBoundingClientRect().top));
  }

  function onArrow(event: KeyboardEvent<HTMLDivElement>) {
    onKeyDown(event);
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!by || event.defaultPrevented || event.target instanceof HTMLInputElement) return;
    event.preventDefault();
    if (!open) return setOpen(true);
    const rows = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-row]")];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    rows[at < 0 ? 0 : (at + by + rows.length) % rows.length]?.focus();
  }

  const rows = (heading: string, list: Player[]) => list.length > 0 && (
    <div role="group" aria-label={heading} className={styles.rows}>
      <small>{heading}</small>
      {list.map((player) => {
        const chosen = player.playerId === choice.player;
        return (
          <button key={player.playerId} type="button" data-row aria-pressed={chosen} onClick={() => pick(player)}>
            <TeamHelmet code={player.team ?? ""} />
            <span>{player.name}</span>
            <small>{player.position}</small>
            {chosen && <Check aria-hidden size={17} />}
          </button>
        );
      })}
    </div>
  );

  return (
    <div ref={root} className={styles.player} onKeyDown={onArrow}>
      <button
        ref={button} type="button" className={menu.control} aria-haspopup="dialog" aria-expanded={open}
        aria-label={`Player${selected ? `, ${selected.name}` : ""}`}
        onClick={() => setOpen(!open)}
      >
        <span className={styles.person}>
          {!absence && <TeamHelmet code={selected?.team ?? ""} />}
          <span>{selected ? lastName(selected.name) : "Player"}</span>
        </span>
        <ChevronDown aria-hidden size={16} />
      </button>
      {open && (
        <div role="dialog" aria-label="Player" className={styles.popup}>
          <PlayerPicker inline recent={recent} onPick={pick} onFocus={makeRoom}>
            {absence
              ? <>{rows("Chosen", selected ? [selected] : [])}{rows("Recent", recent)}</>
              : rows(teamName(selected?.team), players)}
          </PlayerPicker>
        </div>
      )}
    </div>
  );
}

/** The season in one small field. Pressing it, or dragging along it, opens the big one from the desktop page. */
function WeekField({ week, first, current, onChange }: {
  week: number;
  first: number;
  current?: number;
  onChange: (week: number) => void;
}) {
  const { root, button, open, setOpen, onKeyDown } = usePopup();
  const press = useRef<{ x: number; dragged?: boolean } | null>(null);
  return (
    <div ref={root} className={styles.week} data-open={open || undefined} onKeyDown={onKeyDown}>
      <button type="button" aria-label="Previous week" disabled={week <= first} onClick={() => onChange(week - 1)}>
        <ChevronLeft aria-hidden size={18} />
      </button>
      <button
        ref={button} type="button" className={styles.field} aria-haspopup="dialog" aria-expanded={open}
        aria-label={`Week ${week}. Choose a week`}
        style={{ "--week": week, "--now": current } as CSSProperties}
        onPointerDown={(event) => { press.current = { x: event.clientX }; }}
        onPointerMove={(event) => {
          if (!press.current || !event.buttons || Math.abs(event.clientX - press.current.x) <= 4) return;
          press.current.dragged = true;
          setOpen(true);
        }}
        onClick={() => {
          // A drag ends with a click too, and has already opened it.
          if (!press.current?.dragged) setOpen(!open);
          press.current = null;
        }}
      >
        <Stripes before={week} />
        {current !== undefined && current !== week && <i aria-hidden data-now />}
        <i aria-hidden />
        <b aria-hidden>Week {week}</b>
      </button>
      {open && (
        <div role="dialog" aria-label="Week" className={styles.popup}>
          <WeekPicker week={week} first={first} current={current} onChange={onChange}>
            {(_, distance) => (
              <p>
                <strong>Week</strong>
                {distance}{week === 1 ? "No games yet" : `Data through Week ${week - 1}`}
              </p>
            )}
          </WeekPicker>
        </div>
      )}
      <button type="button" aria-label="Next week" disabled={week >= LAST_WEEK} onClick={() => onChange(week + 1)}>
        <ChevronRight aria-hidden size={18} />
      </button>
      <span className="sr-only" aria-live="polite">Week {week}</span>
    </div>
  );
}

const Stripes = ({ before }: { before: number }) => (
  <span aria-hidden className={styles.stripes}>
    {Array.from({ length: LAST_WEEK }, (_, index) => <span key={index} data-used={index + 1 < before || undefined} />)}
  </span>
);

/**
 * The phone's controls: what to look at in the first row, and when in the second. They stick to the top of the screen
 * until the result has passed, so a change never needs a scroll.
 */
export default function PhoneControls({
  choice, current, recent, currentWeek, onFeature, onPick, onWeek, season, position, team, teammate,
}: {
  choice: Choice;
  current?: Player;
  recent: Player[];
  /** The week being played now, in its own season. */
  currentWeek?: number;
  onFeature: (feature: Feature) => void;
  onPick: (player: Player) => void;
  onWeek: (week: number) => void;
  /** The dropdowns both layouts have. */
  season: ReactNode;
  position: ReactNode;
  team: ReactNode;
  teammate: ReactNode;
}) {
  const { feature, week } = choice;
  const bar = useRef<HTMLElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    // The top pixel row of the screen is left out, so the bar is only cut off by it while it sticks there.
    const observer = new IntersectionObserver(
      ([entry]) => setStuck(entry.boundingClientRect.top < 1),
      { rootMargin: "-1px 0px 0px", threshold: 1 },
    );
    observer.observe(bar.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={bar} aria-label="Request" className={styles.controls} data-stuck={stuck || undefined}>
      <div className={styles.row} data-feature={feature}>
        <div className={styles.endpoint}>
          <Dropdown
            label="Endpoint"
            value={feature}
            options={features.map(({ id, label, Icon }) => ({ id, label, icon: <Icon aria-hidden size={17} /> }))}
            selected={feature === "absence" ? "Absence" : undefined}
            onChange={(id) => onFeature(id as Feature)}
          >
            <Link prefetch={false} href={docs[feature].href} className={styles.docs}>
              {docs[feature].name} docs<ArrowUpRight aria-hidden size={16} />
            </Link>
          </Dropdown>
        </div>
        {feature === "signals" ? (
          <>
            <div className={styles.position}>{position}</div>
            <div className={styles.team}>{team}</div>
          </>
        ) : (
          <PlayerField choice={choice} current={current} recent={recent} onPick={onPick} />
        )}
        {feature === "absence" && <div className={styles.teammate}>{teammate}</div>}
      </div>
      <div className={styles.row}>
        <div className={styles.season}>{season}</div>
        {feature === "replay"
          ? <div className={styles.every}><Stripes before={LAST_WEEK + 1} /><span>Weeks 1 to 18</span></div>
          : <WeekField week={week} first={firstWeek(feature)} current={currentWeek} onChange={onWeek} />}
      </div>
    </section>
  );
}
