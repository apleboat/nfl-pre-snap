"use client";

import { useLayoutEffect, useRef } from "react";
import { Check } from "lucide-react";
import styles from "./dropdown.module.css";

/** `code` is the short text on the right, such as "WR DET". */
export type Option = { id: string; label: string; content?: React.ReactNode; code?: string; icon?: React.ReactNode };

const GAP = 7;
/** One scrollbar block and the space after it. */
const BLOCK = 11;

/** The list that opens under a field. The field keeps the keyboard focus and says which row is active. */
export default function Menu({ id, label, options, picked, active, onActive, onPick, heading, children }: {
  id: string;
  label: string;
  options: Option[];
  /** Id of the chosen option. */
  picked?: string;
  /** Index of the row under the mouse or the arrow keys. */
  active: number;
  onActive: (index: number) => void;
  onPick: (index: number) => void;
  heading?: string;
  /** A message under the rows, or instead of them. */
  children?: React.ReactNode;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const grab = useRef(0);

  /** Lights the scrollbar blocks for the rows in view. */
  function drawBar() {
    const { scrollTop, scrollHeight, clientHeight } = list.current!;
    const track = bar.current!;
    track.hidden = scrollHeight <= clientHeight + 1;
    if (track.hidden) return;
    const blocks = Math.floor((clientHeight - 12) / BLOCK);
    const lit = Math.max(3, Math.round((blocks * clientHeight) / scrollHeight));
    const first = Math.round(((blocks - lit) * scrollTop) / (scrollHeight - clientHeight));
    track.style.setProperty("--blocks", String(blocks));
    track.style.setProperty("--lit", String(lit));
    track.style.setProperty("--first", String(first));
  }

  useLayoutEffect(() => {
    drawBar();
    // Opens above the field when there is no room below it.
    const box = menu.current!;
    const field = box.parentElement!.getBoundingClientRect();
    const needed = box.offsetHeight + GAP;
    box.toggleAttribute("data-above", window.innerHeight - field.bottom < needed && field.top >= needed);
  }, [options.length]);

  useLayoutEffect(() => {
    // Scrolls the list only. scrollIntoView could also move the page.
    const row = list.current!.children[active] as HTMLElement | undefined;
    const box = list.current!;
    if (!row) return;
    const top = row.offsetTop - 6;
    const bottom = row.offsetTop + row.offsetHeight + 6;
    if (top < box.scrollTop) box.scrollTop = top;
    else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight;
  }, [active, options.length]);

  function drag(event: React.PointerEvent<HTMLDivElement>) {
    const track = event.currentTarget;
    const thumb = track.lastElementChild as HTMLElement;
    const pointer = event.clientY - track.getBoundingClientRect().top;
    if (event.type === "pointerdown") {
      track.setPointerCapture(event.pointerId);
      const inside = pointer - thumb.offsetTop;
      grab.current = inside >= 0 && inside <= thumb.offsetHeight ? inside : thumb.offsetHeight / 2;
    } else if (!track.hasPointerCapture(event.pointerId)) return;
    const { scrollHeight, clientHeight } = list.current!;
    list.current!.scrollTop =
      ((pointer - grab.current) / (track.offsetHeight - thumb.offsetHeight)) * (scrollHeight - clientHeight);
  }

  return (
    // Keeps focus in the field while the list is clicked, scrolled or dragged.
    <div ref={menu} className={styles.menu} onMouseDown={(event) => event.preventDefault()}>
      {heading && <small className={styles.heading}>{heading}</small>}
      {/* The field has the focus and the arrow keys, so the list itself isn't a tab stop. */}
      <ul ref={list} id={id} role="listbox" aria-label={label} tabIndex={-1} onScroll={drawBar}>
        {options.map((option, index) => (
          <li
            key={option.id}
            id={`${id}-${index}`}
            role="option"
            aria-selected={option.id === picked}
            data-active={index === active || undefined}
            onMouseMove={() => { if (index !== active) onActive(index); }}
            onClick={() => onPick(index)}
          >
            {option.icon}
            <span>{option.content ?? option.label}</span>
            {option.code && <small>{option.code}</small>}
            {option.id === picked && <Check aria-hidden size={17} />}
          </li>
        ))}
      </ul>
      <div ref={bar} hidden aria-hidden className={styles.scrollbar} onPointerDown={drag} onPointerMove={drag}>
        <div />
      </div>
      {children}
    </div>
  );
}
