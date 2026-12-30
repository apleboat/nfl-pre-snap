"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Loader, Search, X } from "lucide-react";
import styles from "../dropdown.module.css";
import TeamHelmet from "../team-helmet";
import { city, teams } from "../teams";
import Menu from "../menu";
import { request } from "../playground-client";

export type Player = { playerId: string; name: string; position?: string | null; team?: string | null };
type Answer = { text: string; players: Player[] } | { text: string; error: string };

export const lastName = (name: string) => name.split(" ").slice(1).join(" ") || name;

export function teamName(team?: string | null) {
  return team && Object.hasOwn(teams, team) ? city(team) : "No team";
}

// Match PlayerSearchService's accent and punctuation folding, keeping the original spelling.
const normalize = (text: string) => text.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");

function highlight(name: string, query: string) {
  const needle = normalize(query);
  const start = normalize(name).indexOf(needle);
  if (!needle || start < 0) return name;
  const letters = [...name];
  const indices = letters.flatMap((letter, i) => normalize(letter) ? [i] : []);
  const from = indices[start];
  const to = indices[start + needle.length - 1] + 1;
  return <>{letters.slice(0, from)}<strong>{letters.slice(from, to)}</strong>{letters.slice(to)}</>;
}

export default function PlayerPicker({ recent, onPick, inline, onFocus, children }: {
  recent: Player[];
  onPick: (player: Player) => void;
  /** Lists the matches below the search instead of over the page, in one line each. */
  inline?: boolean;
  onFocus?: () => void;
  /** Shows while nobody is searching. */
  children?: React.ReactNode;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [answer, setAnswer] = useState<Answer>();
  const open = typed !== null;
  const text = typed?.trim() ?? "";
  const ready = normalize(text).length >= 2;
  const search = answer?.text === text ? answer : undefined;
  const players = !text ? recent : search && "players" in search ? search.players : [];
  const searching = ready && !search;
  const miss = search && "players" in search && !players.length;
  const message = searching ? "Searching players"
    : search && "error" in search ? search.error
    : miss ? `No players match “${text}”`
    : !players.length ? "Type at least 2 letters of a name."
    : null;
  const hint = miss ? "Check the spelling or try a last name." : "";

  function edit(value: string | null) {
    setActive(0);
    setTyped(value);
    if (value?.trim() !== text) setAnswer(undefined);
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.altKey || event.ctrlKey || event.defaultPrevented) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select, [role=textbox]"))) return;
      event.preventDefault();
      input.current?.focus();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  useEffect(() => {
    if (!ready) return;
    let outdated = false;
    const timer = setTimeout(async () => {
      const run = await request(`/api/v1/players?name=${encodeURIComponent(text)}`);
      if (outdated || "running" in run) return;
      if ("error" in run) setAnswer({ text, error: run.error });
      else {
        const players = (run.data as Player[]).sort((a, b) => Number(!!b.team) - Number(!!a.team));
        setAnswer({ text, players });
      }
    }, 250);
    return () => {
      outdated = true;
      clearTimeout(timer);
    };
  }, [text, ready]);

  function pick(player: Player) {
    onPick(player);
    edit(null);
    // Closes a phone's keyboard. With a mouse, the field keeps the focus for the next search.
    if (matchMedia("(pointer: coarse)").matches) input.current?.blur();
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "/" && !open) {
      event.preventDefault();
      edit("");
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) edit("");
      else if (players.length) {
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActive((active + step + players.length) % players.length);
      }
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (players[active]) pick(players[active]);
    }
  }

  return (
    <div className={`${styles.field} ${styles.search}`} data-inline={inline}>
      <label htmlFor={id}>Player</label>
      <div className={styles.box}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) edit(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.preventDefault();
            input.current?.focus();
            edit(null);
          }
        }}
      >
        <Search aria-hidden size={16} />
        <input
          ref={input} id={id} role="combobox" placeholder="Search players"
          aria-keyshortcuts="/" aria-expanded={open} aria-controls={open ? `${id}-list` : undefined}
          aria-autocomplete="list"
          aria-activedescendant={open && players[active] ? `${id}-list-${active}` : undefined}
          autoComplete="off" spellCheck={false} className={styles.control}
          value={typed ?? ""}
          onFocus={() => { if (!open) edit(""); onFocus?.(); }} onClick={() => { if (!open) edit(""); }}
          onChange={(event) => edit(event.target.value)}
          onKeyDown={onKeyDown}
        />
        {!open && <kbd aria-hidden>/</kbd>}
        {typed && (
          <button type="button" aria-label="Clear search" className={styles.icon}
            onMouseDown={(event) => event.preventDefault()} onClick={() => { input.current?.focus(); edit(""); }}>
            <X aria-hidden size={16} />
          </button>
        )}
        {open && (
          <Menu
            id={`${id}-list`} label="Players" heading={!text && players.length ? "Recent" : undefined}
            options={players.map(({ playerId, name, position, team }) => ({
              id: playerId, label: name, icon: <TeamHelmet code={team ?? ""} />,
              ...(inline
                ? { content: <>{highlight(name, text)}<span className="sr-only">, {teamName(team)}</span></>, code: position ?? undefined }
                : { content: <>{highlight(name, text)}<small>{[position, teamName(team)].filter(Boolean).join(", ")}</small></> }),
            }))}
            active={active} onActive={setActive} onPick={(index) => pick(players[index])}
          >
            {message && <div className={styles.message}>
              {searching && <Loader aria-hidden size={16} />}
              <span>{message}{hint && <small>{hint}</small>}</span>
            </div>}
          </Menu>
        )}
        {!open && children}
        <p role="status" className="sr-only">
          {open && (message ? [message, hint].join(" ") : `${players.length} ${players.length === 1 ? "player" : "players"}`)}
        </p>
      </div>
    </div>
  );
}
