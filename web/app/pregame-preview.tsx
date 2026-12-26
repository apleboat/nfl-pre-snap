"use client";

import { useState } from "react";
import { requests } from "./requests";
import styles from "./launch.module.css";

// First seven games from receiving_2025_sample.csv. Keep the demo independent of Spring.
const games = [
  { week: 1, matchup: "DET at GB", yards: 45, catches: 4, tds: 0 },
  { week: 2, matchup: "CHI at DET", yards: 115, catches: 9, tds: 3 },
  { week: 3, matchup: "DET at BAL", yards: 77, catches: 7, tds: 1 },
  { week: 4, matchup: "CLE at DET", yards: 70, catches: 7, tds: 2 },
  { week: 5, matchup: "DET at CIN", yards: 100, catches: 8, tds: 0 },
  { week: 6, matchup: "DET at KC", yards: 45, catches: 9, tds: 0 },
  { week: 7, matchup: "TB at DET", yards: 86, catches: 6, tds: 1 },
];

export default function PregamePreview() {
  const [index, setIndex] = useState(5);
  const [json, setJson] = useState(false);
  const { week, matchup } = games[index];
  const prior = games.filter(game => game.week < week);
  const sum = (key: "yards" | "catches" | "tds") =>
    prior.reduce((total, game) => total + game[key], 0);
  const receivingYards = sum("yards");
  const yardsPerGame = Number((receivingYards / prior.length).toFixed(1));
  const excerpt = {
    cutoffWeek: week,
    sampleSize: prior.length,
    totals: { receivingYards, yardsPerGame },
  };

  return (
    <>
      <section className={styles.card} aria-label="Sample pregame research">
        <header>
          <div>
            <h2>Amon-Ra St. Brown</h2>
            <p>DET / WR / RECEIVING</p>
          </div>
          <div role="group" aria-label="Preview format" className={styles.toggle}>
            <button aria-pressed={!json} onClick={() => setJson(false)}>Trend</button>
            <button aria-pressed={json} onClick={() => setJson(true)}>JSON</button>
          </div>
        </header>
        <div className={styles.week}>
          <button aria-label="Previous week" disabled={index <= 1}
            onClick={() => setIndex(index - 1)}>‹</button>
          <span aria-live="polite">Before Week {week} · {matchup}</span>
          <button aria-label="Next week" disabled={index === games.length - 1}
            onClick={() => setIndex(index + 1)}>›</button>
        </div>
        <div className={styles.formats}>
          <div aria-hidden={!json}>
            <div className={styles.request}>
              <b>GET</b> <code>{requests[1].path}<wbr /><span>?beforeWeek={week}</span></code>
            </div>
            <div className={styles.response}>
              <pre aria-label="JSON response excerpt">{JSON.stringify(excerpt, null, 2)}</pre>
              <div>
                <small>PRE-KICKOFF CUTOFF</small>
                <h3>{week === 2 ? "Week 1" : `Weeks 1–${week - 1}`} only</h3>
                <p>Week {week} and later games stay out of the trend, even after the season ends.</p>
              </div>
            </div>
          </div>
          <div aria-hidden={json}>
            <dl className={styles.stats}>
              <div><dt>Yards / game</dt><dd>{yardsPerGame}</dd></div>
              <div><dt>Catches</dt><dd>{sum("catches")}</dd></div>
              <div><dt>TDs</dt><dd>{sum("tds")}</dd></div>
            </dl>
            <figure>
              <figcaption>Receiving yards <span>{prior.length} {prior.length === 1 ? "game" : "games"} included</span></figcaption>
              <ol className={styles.chart}>
                {prior.map(game => (
                  <li key={game.week} aria-label={`Week ${game.week}, ${game.yards} yards`}>
                    {game.yards}
                    <i style={{ height: Math.round(game.yards * 0.44) }} />
                    <span>W{game.week}</span>
                  </li>
                ))}
                <li aria-label={`Week ${week} excluded`}>OUT<span>W{week}</span></li>
              </ol>
            </figure>
          </div>
        </div>
      </section>
      <p className={styles.note}>Week {week} and later games are excluded.</p>
    </>
  );
}
