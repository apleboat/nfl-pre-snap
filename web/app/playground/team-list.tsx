import { useEffect, useState } from "react";
import { recall } from "../playground-client";
import TeamHelmet from "../team-helmet";
import { teamName, type Player } from "./player-picker";
import type { Choice } from "./url-state";
import styles from "./playground.module.css";

type Group = { window: string; players: Player[] };
type Entry = Omit<Player, "name"> & { playerName: string };

/** The team's four leaders by targets. A chosen player who isn't one of them goes first instead of the fourth. */
function withChosen(chosen: Player, players: Player[]) {
  const leaders = players.slice(0, 4);
  return leaders.some(p => p.playerId === chosen.playerId) ? leaders : [chosen, ...leaders.slice(0, 3)];
}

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
    const leadersOf = (team: string) => recall(`/api/v1/teams/${encodeURIComponent(team)}/players?season=${season}${cutoff}`);
    const show = (players: Player[]) => setGroup({ window: windowKey, players });

    /** Most players stay on their team, so one request for its players is often enough. */
    async function sameTeam() {
      const team = group?.players.find(p => p.playerId === player)?.team;
      if (absence || !team) return false;
      const run = await leadersOf(team);
      const players = "data" in run ? run.data as Player[] : [];
      const chosen = players.find(p => p.playerId === player);
      if (chosen && !stale) show(withChosen(chosen, players));
      return chosen !== undefined;
    }

    async function load() {
      if (await sameTeam() || stale) return;
      const directory = await recall(`/api/v1/seasons/${season}/players?playerId=${encodeURIComponent(player)}${cutoff}`);
      if (stale) return;
      if ("error" in directory && directory.retryIn) timer = setTimeout(load, (directory.retryIn + 1) * 1000);
      if (!("data" in directory)) return;
      const entry = (directory.data as Entry[]).find(p => p.playerId === player);
      if (!entry) return;
      const chosen: Player = { playerId: player, name: entry.playerName, team: entry.team, position: entry.position };
      let players = [chosen];
      if (!absence && entry.team) {
        const run = await leadersOf(entry.team);
        if (stale) return;
        if ("data" in run) players = withChosen(chosen, run.data as Player[]);
      }
      show(players);
    }
    // Quick week changes only ask for the last one, so they don't use up the visitor's request limit.
    let timer = setTimeout(load, group ? 1000 : 0);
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
