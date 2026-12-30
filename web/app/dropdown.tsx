"use client";

import { useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import Menu, { type Option } from "./menu";
import styles from "./dropdown.module.css";

const PAGE = 6;
/** How long typed letters add up to one word, in milliseconds. */
const PAUSE = 700;

/** Replaces the browser's own select. Arrow keys move, Enter picks, Escape closes and letters jump to a match. */
export default function Dropdown({ label, value, options, selected, onChange, children }: {
  label: string;
  value: string;
  options: Option[];
  selected?: React.ReactNode;
  onChange: (id: string) => void;
  /** A link under the options. */
  children?: React.ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const chosen = Math.max(0, options.findIndex((option) => option.id === value));
  const [active, setActive] = useState(chosen);
  const typed = useRef({ text: "", at: 0 });
  const box = useRef<HTMLDivElement>(null);

  function show(index = chosen) {
    setActive(index);
    setOpen(true);
  }

  function pick(index: number) {
    setOpen(false);
    if (options[index].id !== value) onChange(options[index].id);
  }

  function jump(letter: string, now: number) {
    const recent = now - typed.current.at < PAUSE ? typed.current.text : "";
    const text = recent + letter.toLowerCase();
    typed.current = { text, at: now };
    // The same letter again moves to the next match, like the browser's own menu.
    const repeated = [...text].every((each) => each === text[0]);
    const from = (open ? active : chosen) + (repeated ? 1 : 0);
    const search = repeated ? text[0] : text;
    const order = options.map((_, index) => (from + index) % options.length);
    show(order.find((index) => options[index].label.toLowerCase().startsWith(search)) ?? (open ? active : chosen));
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const { key } = event;
    if (event.ctrlKey || event.metaKey) return;
    const spelling = event.timeStamp - typed.current.at < PAUSE && typed.current.text !== "";
    const last = options.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(last, active + 1),
      ArrowUp: Math.max(0, active - 1),
      PageDown: Math.min(last, active + PAGE),
      PageUp: Math.max(0, active - PAGE),
      Home: 0,
      End: last,
    };

    if (key.length === 1 && (key !== " " || spelling)) jump(key, event.timeStamp);
    else if (key === "Enter" || key === " ") {
      if (open) pick(active);
      else show();
    }
    else if (key in moves && !open) show(key === "Home" || key === "End" ? moves[key] : chosen);
    else if (key in moves) setActive(moves[key]);
    else return;
    event.preventDefault();
  }

  return (
    <div className={styles.field}>
      <span id={`${id}-label`}>{label}</span>
      <div
        ref={box}
        className={styles.box}
        onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !open) return;
          event.preventDefault();
          box.current!.querySelector("button")!.focus();
          setOpen(false);
        }}
      >
        <button
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-labelledby={`${id}-label`}
          aria-activedescendant={open ? `${id}-list-${active}` : undefined}
          className={styles.control}
          // Safari doesn't focus a button on click, and the keys need the focus here.
          onClick={(event) => { event.currentTarget.focus(); if (open) setOpen(false); else show(); }}
          onKeyDown={onKeyDown}
        >
          <span>{selected ?? options[chosen]?.label ?? value}</span>
          <ChevronDown aria-hidden size={18} />
        </button>
        {open && (
          <Menu
            id={`${id}-list`} label={label} options={options} picked={value}
            active={active} onActive={setActive} onPick={pick}
          >
            {children}
          </Menu>
        )}
      </div>
    </div>
  );
}
