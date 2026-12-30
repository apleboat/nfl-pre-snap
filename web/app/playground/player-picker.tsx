"use client";

import { useEffect, useId, useState } from "react";
import { ChevronDown, Loader, X } from "lucide-react";
import styles from "../dropdown.module.css";
import TeamHelmet from "../team-helmet";
import { city } from "../teams";
import Menu from "../menu";
import { request } from "../playground-client";

type Player = { playerId: string; name: string; position: string | null; team: string | null };
type Search = { text: string; players: Player[] } | { text: string; error: string };

const MIN_LETTERS = 2;
const PAUSE = 250;
const MAX_SHOWN = 50;

/** A text box with a list of matches. Arrow keys move through the list, Enter picks and Escape closes. */
export default function PlayerPicker({ playerId, name, team, position, onPick }: {
  playerId: string;
  name: string;
  team?: string | null;
  position?: string | null;
  onPick: (player: Player) => void;
}) {
  const id = useId();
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
  const searching = ready && !answer;
  // Shown under the rows, or instead of them.
  const message = !ready ? "Type at least 2 letters of a name."
    : searching ? "Searching players"
    : "error" in answer! ? answer.error
    : !total ? `No players match “${text}”. Check the spelling.`
    : total > MAX_SHOWN ? `First ${MAX_SHOWN} of ${total} players. Type more letters to narrow it down.` : null;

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
      setActive((active + step + players.length) % players.length);
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (players[active]) pick(players[active]);
    }
  }

  return (
    <div className={styles.field}>
      <label htmlFor={id}>Player</label>
      <div className={styles.box}>
        {!open && team && <span className={styles.identity}><TeamHelmet code={team} /><small>{[position, city(team)].filter(Boolean).join(", ")}</small></span>}
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && players[active] ? `${id}-list-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          className={styles.control}
          value={typed ?? name}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setTyped(event.target.value)}
          onClick={(event) => { if (!open) { event.currentTarget.select(); setTyped(""); } }}
          onBlur={() => setTyped(null)}
          onKeyDown={onKeyDown}
        />
        {open ? (
          // Escape does this for the keyboard, so it isn't an extra tab stop.
          <button
            type="button" tabIndex={-1} aria-label="Clear search" className={styles.icon}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setTyped(typed ? "" : null)}
          >
            <X aria-hidden size={18} />
          </button>
        ) : (
          <span className={styles.icon}><ChevronDown aria-hidden size={18} /></span>
        )}
        {open && (
          <Menu
            id={`${id}-list`}
            label="Players"
            options={players.map(({ playerId, name, position, team }) =>
              ({ id: playerId, label: name, code: [position, team].filter(Boolean).join(" ") }))}
            picked={playerId}
            active={active}
            onActive={setActive}
            onPick={(index) => pick(players[index])}
          >
            {message && <p className={styles.message}>{searching && <Loader aria-hidden size={16} />}{message}</p>}
          </Menu>
        )}
        <p role="status" className="sr-only">
          {open && (message ?? `${total} ${total === 1 ? "player" : "players"}`)}
        </p>
      </div>
    </div>
  );
}
