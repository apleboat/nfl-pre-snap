import type { Matchup } from "./api-types";
import { city } from "./teams";
import styles from "./research.module.css";

const MAX_BARS = 6;

/** "Weeks 1 to 5", or "Week 18" when there is only one. */
export const weekRange = (from: number, to: number) =>
  from === to ? `Week ${from}` : `Weeks ${from} to ${to}`;

function Side({
  name,
  average,
  unit,
  games,
  defense,
}: {
  name: React.ReactNode;
  average: number | null;
  unit: React.ReactNode;
  games: { week: number; yards: number | null }[];
  defense?: boolean;
}) {
  const shown = games.slice(-MAX_BARS);
  const max = Math.max(1, ...shown.map((game) => game.yards ?? 0));

  return (
    <div className={styles.side} data-defense={defense || undefined}>
      <h4>{name}</h4>
      {average === null ? (
        <p>No earlier games, so there is no average yet.</p>
      ) : (
        <>
          <strong>{average.toFixed(1)}</strong>
          <p>{unit}</p>
        </>
      )}
      <ol>
        {shown.map(({ week, yards }) => (
          <li key={week}>
            <span>{yards ?? "n/a"}</span>
            <div style={{ height: Math.round(((yards ?? 0) / max) * 72) }} />
            <small><span className="sr-only">Week </span>{week}</small>
          </li>
        ))}
      </ol>
      {games.length > MAX_BARS && <p>Last {MAX_BARS} of {games.length} games</p>}
    </div>
  );
}

export default function MatchupChart({ data }: { data: Matchup }) {
  const { player, defense, opponent, team, week } = data;
  const own = team ? city(team.code) : player.playerName;
  const other = opponent && city(opponent.team);
  const title = !other ? (data.status === "BYE" ? `${own} has a bye` : "No matchup found")
    : opponent.venue === "HOME" ? `${other} at ${own}`
    : opponent.venue === "AWAY" ? `${own} at ${other}`
    : `${own} vs ${other}`;

  return (
    <div className={styles.result}>
      <h3>{title}</h3>
      <p>Week {week} of {data.season}, {week > 1 ? `using ${weekRange(1, week - 1)}` : "with no earlier weeks to use"}</p>
      <div className={styles.sides}>
        <Side
          name={player.playerName}
          average={player.totals.yardsPerGame}
          unit={<><span className={styles.wide}>receiving </span>yards a game</>}
          games={player.games.map((game) => ({ week: game.week, yards: game.receivingYards }))}
        />
        <div className={styles.scrimmage} />
        {defense ? (
          <Side
            defense
            name={<><span className={styles.wide}>{city(defense.team)}</span><span className={styles.narrow}>{defense.team}</span> defense</>}
            average={defense.passingYardsAllowed.perGame}
            unit={<><span className={styles.wide}>passing yards allowed a game</span><span className={styles.narrow}>pass yds allowed</span></>}
            games={defense.games.map((game) => ({ week: game.week, yards: game.passingYardsAllowed }))}
          />
        ) : (
          <div className={styles.side}><p>{data.message}</p></div>
        )}
      </div>
    </div>
  );
}
