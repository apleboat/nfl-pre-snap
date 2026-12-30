import { useEffect, useState } from "react";
import { request } from "../playground-client";
import TeamHelmet from "../team-helmet";
import { teamName, type Player } from "./player-picker";
import type { Choice } from "./url-state";
import styles from "./playground.module.css";

type Group = { window: string; players: Player[] };
type Entry = Omit<Player, "name"> & { playerName: string };

/**
 * The chosen player, and their team's leaders unless the endpoint is about one player.
 * The search result's latest team can differ from the one before a historical cutoff.
 */
export function useRoster(choice: Choice, current?: Player) {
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
    // Quick week changes only ask for the last one, so they don't use up the visitor's request limit.
    const timer = setTimeout(load, group ? 300 : 0);
    return () => { stale = true; clearTimeout(timer); };
  }, [visible, group, windowKey, player, season, cutoff, absence, unassigned]);

  const players = visible ?? (current ? [current] : []);
  return { players, selected: players.find(p => p.playerId === player) };
}

export default function TeamList({ choice, current, onPick }: {
  choice: Choice;
  current?: Player;
  onPick: (player: Player) => void;
}) {
  const { players, selected } = useRoster(choice, current);
  if (!selected) return null;
  const { player } = choice;
  const team = teamName(selected.team);
  const helmet = <TeamHelmet code={selected.team ?? ""} />;
  if (choice.feature === "absence") return (
    <div className={styles.chosen}>
      {helmet}
      <span>{selected.name}<small>{[selected.position, team].filter(Boolean).join(", ")}</small></span>
    </div>
  );
  return (
    <div className={styles.roster} role="group" aria-label={team}>
      <small>{helmet}{team === "No team" ? team : <span>{team}</span>}</small>
      {players.map(p => (
        <button key={p.playerId} aria-pressed={p.playerId === player}
          onClick={() => { if (p.playerId !== player) onPick(p); }}>
          <span>{p.name}</span><small>{p.position}</small>
        </button>
      ))}
    </div>
  );
}
