import { Football } from "../illustrations";
import WeekBars, { Key } from "../week-bars";
import { firstSeason, firstSnapSeason, lastSeason } from "./content/seasons";
import styles from "./figures.module.css";

// The drawings are hidden from screen readers. The page gives them the same facts in words.
// The backtest chart isn't, because its weeks can be picked with the keyboard.

/** Amon-Ra St. Brown, 2025 receiving yards. Week 8 was a bye. */
const yards = [45, 115, 77, 70, 100, 45, 86, null, 97, 58, 42, 149, 0, 92, 164, 54, 68, 139];
const cutoff = 6;

function Cutoff() {
  const used = yards.slice(0, cutoff - 1).filter((value) => value !== null);
  const total = used.reduce((sum, value) => sum + value, 0);
  return (
    <div aria-hidden className={styles.cutoff}>
      <div className={styles.sides}>
        <p><strong>Used in the answer</strong>Weeks 1 to {cutoff - 1}</p>
        <p><strong>Left out</strong>Week {cutoff} and later</p>
      </div>
      <div className={styles.field}>
        {yards.map((value, index) => {
          const week = index + 1;
          return (
            <div key={week} data-used={week < cutoff || undefined} data-kickoff={week === cutoff || undefined}>
              <b>{week < cutoff ? value ?? "bye" : "?"}</b>
              <span>{week}</span>
              {week === cutoff && <Football />}
            </div>
          );
        })}
      </div>
      <div className={styles.result}>
        <code>beforeWeek={cutoff}</code>
        <p>{total} receiving yards in {used.length} games, <strong>{(total / used.length).toFixed(1)} a game</strong></p>
      </div>
    </div>
  );
}

const answers = [
  { value: "0", title: "Zero stats", text: "Week 13. He played 4 snaps and had no yards.", result: "Counts in the average" },
  { value: "bye", title: "No game", text: "Week 8. Detroit had the week off.", result: "Left out of the average" },
  { value: "null", title: "No sample", text: "Before Week 1. Nothing has been played.", result: "There is no average" },
];

function MissingGames() {
  return (
    <div aria-hidden className={styles.answers}>
      {answers.map(({ value, title, text, result }) => (
        <div key={value}>
          <b>{value}</b>
          <p><strong>{title}</strong>{text}</p>
          <em>{result}</em>
        </div>
      ))}
    </div>
  );
}

function Last5Chart() {
  const games = [4, 5, 6, 7, 9].map((week) => ({ week, value: yards[week - 1]! }));
  const most = Math.max(...games.map(({ value }) => value));
  const average = games.reduce((sum, { value }) => sum + value, 0) / games.length;
  return (
    <div aria-hidden className={styles.chart}>
      <div>
        <p><strong>Amon-Ra St. Brown</strong>Receiving yards, last 5 games before Week 10</p>
        <p><b>{average.toFixed(1)}</b> a game</p>
      </div>
      <div className={styles.bars}>
        {games.map(({ week, value }) => (
          <div key={week}><b>{value}</b><i style={{ height: Math.round((value / most) * 140) }} /><span>Week {week}</span></div>
        ))}
      </div>
    </div>
  );
}

function Seasons() {
  const all = Array.from({ length: lastSeason - firstSeason + 1 }, (_, index) => firstSeason + index);
  return (
    <div aria-hidden className={styles.seasons}>
      {[{ name: "Player and team box scores", from: firstSeason }, { name: "Snap counts", from: firstSnapSeason }].map(({ name, from }) => (
        <div key={name}>
          <p><strong>{name}</strong>{from} to {lastSeason}</p>
          <div>{all.map((season) => <i key={season} data-kind={season < from ? "none" : season === lastSeason ? "playing" : undefined} />)}</div>
        </div>
      ))}
      <p>One block per season. {lastSeason} is darker because it is still being played.</p>
    </div>
  );
}

/** What the code in the guide draws, before Week 10 and before the first game. */
function ReceiverCard() {
  const bars = [4, 5, 6, 7, 9].map((week) => ({ week, value: yards[week - 1] }));
  return (
    <div aria-hidden className={styles.receivers}>
      <div>
        <p><strong>Amon-Ra St. Brown</strong>Week 10 at WAS</p>
        <p><b>79.4</b> yards a game, 8 games</p>
        <WeekBars bars={bars} />
      </div>
      <div>
        <p><strong>Amon-Ra St. Brown</strong>Week 1 at GB</p>
        <p>No games yet</p>
      </div>
    </div>
  );
}

function Backtest() {
  const bars = yards.map((value, index) => {
    const earlier = yards.slice(0, index).filter((each) => each !== null);
    const average = earlier.reduce((sum, each) => sum + each, 0) / earlier.length;
    return { week: index + 1, value, average, missing: "bye" as const, tone: value !== null && value < average ? "below" as const : undefined };
  }).slice(3);
  return (
    <div className={styles.backtest}>
      <div>
        <p><strong>Amon-Ra St. Brown</strong>Receiving yards, Weeks 4 to 18 of 2025</p>
        <WeekBars season bars={bars} />
        <Key items={[["Season average before the game", "average"], ["Above it"], ["Below it", "below"]]} />
      </div>
      <dl>
        <div><dt>Season average</dt><dd><b>37.0</b> yards off a game</dd></div>
        <div><dt>Last 3 games</dt><dd><b>38.4</b> yards off a game</dd></div>
      </dl>
    </div>
  );
}

export const figures = {
  cutoff: Cutoff, "missing-games": MissingGames, "last-5-chart": Last5Chart, seasons: Seasons,
  "receiver-card": ReceiverCard, backtest: Backtest,
};
