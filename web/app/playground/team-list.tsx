import { useEffect, useState } from "react";
import { request } from "../playground-client";
import Dropdown from "../dropdown";
import TeamHelmet from "../team-helmet";
import { teamName, type Player } from "./player-picker";
import type { Choice } from "./url-state";
import styles from "./playground.module.css";

type Group = { window: string; players: Player[] };
type Entry = Omit<Player, "name"> & { playerName: string };

// The search result's latest team can differ from the one before a historical cutoff.
export default function TeamList({ choice, current, onPick }: {
  choice: Choice;
  current?: Player;
  onPick: (player: Player) => void;
}) {
  const { player, season, week, feature } = choice;
  const absence = feature === "absence";
  const cutoff = feature === "replay" ? "" : `&week=${week}`;
  const windowKey = `${season}${cutoff}${absence ? ":single" : ""}`;
  const [group, setGroup] = useState<Group>();
  // Retain a pinned player even when someone clicks one of the three leaders.
  const unassigned = current?.team === "" || current?.team === null;
  const visible = !unassigned && group?.window === windowKey && group.players.some(p => p.playerId === player)
    ? group.players : undefined;

  useEffect(() => {
    if (visible || unassigned) return;
    let stale = false;
    async function load() {
      const directory = await request(`/api/v1/seasons/${season}/players?playerId=${encodeURIComponent(player)}${cutoff}`);
      if (stale || !("data" in directory)) return;
      const entry = (directory.data as Entry[]).find(p => p.playerId === player);
      if (!entry) return;
      const chosen: Player = { playerId: player, name: entry.playerName, team: entry.team, position: entry.position };
      let players = [chosen];
      if (!absence && entry.team) {
        const run = await request(`/api/v1/teams/${encodeURIComponent(entry.team)}/players?season=${season}${cutoff}`);
        if (stale) return;
        if ("data" in run) {
          const leaders = (run.data as Player[]).slice(0, 4);
          players = leaders.some(p => p.playerId === player) ? leaders : [chosen, ...leaders.slice(0, 3)];
        }
      }
      setGroup({ window: windowKey, players });
    }
    void load();
    return () => { stale = true; };
  }, [visible, windowKey, player, season, cutoff, absence, unassigned]);

  const players = visible ?? (current ? [current] : []);
  const selected = players.find(p => p.playerId === player);
  if (!selected) return null;
  const team = teamName(selected.team);
  const helmet = <TeamHelmet code={selected.team ?? ""} />;
  const chosen = (
    <div className={styles.chosen}>
      {helmet}
      <span>{selected.name}<small>{[selected.position, team].filter(Boolean).join(", ")}</small></span>
    </div>
  );
  if (absence) return chosen;
  return <>
    <div className={`${styles.compact} ${styles.phone}`}>
      {players.length > 1 ? (
        <Dropdown
          label={team} value={player}
          options={players.map(p => ({ id: p.playerId, label: p.name, code: p.position ?? undefined }))}
          selected={<span className={styles.person}>{helmet}<span>{selected.name}</span></span>}
          onChange={id => onPick(players.find(p => p.playerId === id)!)}
        />
      ) : chosen}
    </div>
    <div className={styles.roster} role="group" aria-label={team}>
      <small>{helmet}{team === "No team" ? team : <span>{team}</span>}</small>
      {players.map(p => (
        <button key={p.playerId} aria-pressed={p.playerId === player}
          onClick={() => { if (p.playerId !== player) onPick(p); }}>
          <span>{p.name}</span><small>{p.position}</small>
        </button>
      ))}
    </div>
  </>;
}
