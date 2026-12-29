"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { request } from "../playground-client";
import styles from "./playground.module.css";

type Player = { playerId: string; name: string; position: string | null; team: string | null };
type Search = { text: string; players: Player[] } | { text: string; error: string };

const MIN_LETTERS = 2;
const PAUSE = 250;
const MAX_SHOWN = 50;

/** A text box with a list of matches. Arrow keys move through the list, Enter picks and Escape closes. */
export default function PlayerPicker({ name, onPick }: { name: string; onPick: (player: Player) => void }) {
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  // null means the visitor isn't searching, so the box shows the chosen player.
  const [typed, setTyped] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [search, setSearch] = useState<Search>();

  const text = (typed ?? "").trim();
  const ready = text.length >= MIN_LETTERS;
  const answer = search?.text === text ? search : null;
  const players = answer && "players" in answer ? answer.players.slice(0, MAX_SHOWN) : [];
  const total = answer && "players" in answer ? answer.players.length : 0;
  const open = typed !== null;
  const hint = !ready ? "Type at least 2 letters of a name."
    : !answer ? "Searching…"
    : "error" in answer ? answer.error
    : !total ? `No players match “${text}”. Check the spelling, or try just the last name.`
    : total > MAX_SHOWN ? `First ${MAX_SHOWN} of ${total} players. Type more letters to narrow it down.`
    : `${total} ${total === 1 ? "player" : "players"}`;

  useEffect(() => {
    if (text.length < MIN_LETTERS) return;
    let outdated = false;
    const timer = setTimeout(async () => {
      const run = await request(`/api/players?name=${encodeURIComponent(text)}`);
      if (outdated || "running" in run) return;
      setSearch("error" in run ? { text, error: run.error } : { text, players: run.data as Player[] });
      setActive(0);
    }, PAUSE);
    return () => {
      outdated = true;
      clearTimeout(timer);
    };
  }, [text]);

  function pick(player: Player) {
    onPick(player);
    setTyped(null);
  }

  function move(index: number) {
    setActive(index);
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setTyped(null);
    } else if (event.key === "ArrowDown" && !open) {
      event.preventDefault();
      setTyped("");
    } else if (players.length && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      move((active + step + players.length) % players.length);
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (players[active]) pick(players[active]);
    }
  }

  return (
    <div className={styles.field} data-grow>
      <label htmlFor={id}>Player</label>
      <div className={styles.picker}>
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-describedby={open ? `${id}-hint` : undefined}
          aria-activedescendant={open && players[active] ? `${id}-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          value={typed ?? name}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setTyped(event.target.value)}
          onClick={(event) => { if (!open) event.currentTarget.select(); }}
          onBlur={() => setTyped(null)}
          onKeyDown={onKeyDown}
        />
        <ChevronDown aria-hidden size={18} />
        {/* Keeps focus in the box while the list is clicked or scrolled. */}
        <div className={styles.options} hidden={!open} onMouseDown={(event) => event.preventDefault()}>
          <ul ref={list} id={`${id}-list`} role="listbox" aria-label="Players">
            {players.map((player, index) => (
              <li
                key={player.playerId}
                id={`${id}-${index}`}
                role="option"
                aria-selected={index === active}
                onMouseMove={() => setActive(index)}
                onClick={() => pick(player)}
              >
                <span>{player.name}</span>
                <small>{[player.position, player.team].filter(Boolean).join(", ")}</small>
              </li>
            ))}
          </ul>
          <p id={`${id}-hint`} role="status">{hint}</p>
        </div>
      </div>
    </div>
  );
}
