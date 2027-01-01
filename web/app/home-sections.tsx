import Link from "next/link";
import { ArrowRight, ArrowUpRight, Minus, Plus, Star } from "lucide-react";
import type { Matchup, ReplayWeek } from "./api-types";
import DemoCard from "./demo-card";
import RichText from "./docs/rich-text";
import matchupJson from "./examples/matchup.json";
import replayJson from "./examples/replay.json";
import HeroStadium from "./hero-stadium";
import {
  Cloud,
  DaySky,
  EastStand,
  Floodlight,
  Football,
  Holder,
  Kicker,
  KickTrail,
  NightSky,
  OverShoulderReceiver,
  PlayerShadow,
  ReleaseQuarterback,
  ShortPass,
  SwatDefender,
  Sun,
  Turf,
  WestStand,
} from "./illustrations";
import { weekRange } from "./matchup-chart";
import { replayBars, replayKey } from "./replay-bars";
import { endpointGroups, githubUrl } from "./requests";
import { Sky, Stadium } from "./stadium";
import WeekBars, { Key } from "./week-bars";
import styles from "./home.module.css";

const LAST_WEEK = 18;
const matchup: Matchup = matchupJson;
const replay: ReplayWeek[] = replayJson.weeks;

export function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <Sky />
      <div className={styles.heroCopy}>
        <DaySky className={styles.heroSky} />
        <h1 id="hero-title">
          NFL research, <br />
          <span>as it looked <br className={styles.narrow} />before kickoff.</span>
        </h1>
        <p>
          Player trends, matchups, and role changes using only games played
          before the week you pick. A JSON API with a <Link href="/get-key">free API key</Link>.
        </p>
        <div className={styles.actions}>
          <Link className="action primary" href="/playground">
            Try the API <ArrowRight aria-hidden size={16} />
          </Link>
          <Link className="action secondary" href="/docs">Read the docs</Link>
        </div>
      </div>
      <div className={styles.stage}>
        <Stadium />
        <HeroStadium />
        <DemoCard />
      </div>
    </section>
  );
}

const steps = (yards: number[], average: string) => {
  const total = yards.reduce((sum, value) => sum + value, 0);
  return [
    {
      title: "Pick a player and a week",
      text: "The week you choose is the line of scrimmage. Any regular-season week works.",
      code: `season=${matchup.season}&week=${matchup.week}`,
    },
    {
      title: "Get only the games behind it",
      text: "Totals, trends and matchups are built from those games. Later results never enter the math.",
      code: `${yards.join(" + ")} = ${total}`,
    },
    {
      title: "See what each number rests on",
      text: "Every answer lists its games, how many there were and any reason to be careful.",
      code: `${total} ÷ ${yards.length} games = ${average}`,
    },
  ];
};

export function NothingPastTheLine() {
  const { games, totals } = matchup.player;
  const out = Array.from({ length: LAST_WEEK - matchup.week + 1 }, (_, index) => matchup.week + index);

  return (
    <section className={styles.line} aria-labelledby="line-title">
      <div className={`page-width ${styles.heading}`}>
        <h2 id="line-title">Nothing past <br />the line gets in</h2>
        <p>
          Look up a season average today and it includes games that hadn’t been played yet.
          PRESNAP stops at the week you pick, even after the season ends.
        </p>
      </div>
      <div className={styles.field}>
        <div className={styles.fieldInner}>
          <ol>
            {games.map(({ week, opponent, gameId, receivingYards }, index) => (
              <li key={week}>
                <strong>{receivingYards}</strong>
                <span>
                  {index === 0 && "yards "}
                  {/* Game IDs read season_week_away_home. */}
                  {gameId.endsWith(`_${opponent}`) && "at "}{opponent}
                </span>
                <small><span className={styles.wide}>Week </span><span className={styles.narrow}>W</span>{week}</small>
              </li>
            ))}
          </ol>
          <div className={styles.scrimmage} />
          <div className={styles.out}>
            <p>
              <span className={styles.wide}>{weekRange(matchup.week, LAST_WEEK)} stay out</span>
              <span className={styles.narrow}>Out</span>
            </p>
            <p className={styles.wide}>Even after the season ends</p>
            <div aria-hidden className={styles.wide}>
              {out.map((week) => <span key={week}>{week}</span>)}
            </div>
            <p className={styles.narrow}>W{matchup.week} to W{LAST_WEEK}</p>
          </div>
          <svg aria-hidden="true" className={styles.wide} viewBox="0 0 1184 356">
            <ShortPass shape="wide" x={648} y={125} />
            <ReleaseQuarterback x={497} y={184} scale={172 / 150} />
            <g transform="rotate(20 1095 149.5)"><Football x={1076} y={139} scale={0.86} /></g>
            <SwatDefender x={912} y={170.24} scale={0.86} pants="var(--day-pants)" />
            <OverShoulderReceiver x={1053} y={156.48} scale={0.86} pants="var(--day-pants)" highlight="var(--day-gloves)" />
          </svg>
          {/* Phones draw the same play closer together. */}
          <svg aria-hidden="true" className={styles.narrow} viewBox="0 0 348 234">
            <ShortPass shape="phone" x={196} y={72} />
            <ReleaseQuarterback x={132} y={117} scale={76 / 150} />
            <g transform="rotate(20 312.5 99.5)"><Football x={304} y={95} scale={0.38} /></g>
            <SwatDefender x={233} y={110.92} scale={0.38} pants="var(--day-pants)" />
            <OverShoulderReceiver x={295} y={104.84} scale={0.38} pants="var(--day-pants)" highlight="var(--day-gloves)" />
          </svg>
        </div>
      </div>
      <ol className={`page-width ${styles.how}`}>
        {steps(games.map((game) => game.receivingYards ?? 0), totals.yardsPerGame?.toFixed(1) ?? "").map(({ title, text, code }, index) => (
          <li key={title}>
            <span aria-hidden className={styles.number}>{index + 1}</span>
            <div>
              <h3>{title}</h3>
              <p>{text}</p>
              <code>{code}</code>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SeasonReplay() {
  return (
    <section className={`page-width ${styles.section}`} aria-labelledby="replay-title">
      <div className={styles.heading}>
        <h2 id="replay-title">Then see what <br />really happened</h2>
        <p>
          Amon-Ra St. Brown’s receiving yards in {replayJson.season}, checked each week
          against the average he took into the game.
        </p>
      </div>
      <WeekBars season rows bars={replayBars(replay)} />
      <div className={styles.replayKey}>
        <Key items={replayKey} />
        <Link className={styles.textLink} href="/playground?feature=replay">
          Replay a season <ArrowRight aria-hidden size={17} />
        </Link>
      </div>
    </section>
  );
}

export function ApiReference() {
  return (
    <section className={`page-width ${styles.section} ${styles.reference}`} id="api-reference" aria-labelledby="reference-title">
      <div className={styles.ruled}>
        <h2 id="reference-title">API reference</h2>
        <Link className="action secondary" href="/docs">
          Explore the docs <ArrowUpRight aria-hidden size={17} />
        </Link>
      </div>
      {endpointGroups.map(({ name, about, endpoints }) => (
        <div key={name} className={styles.group}>
          <div>
            <h3>{name}</h3>
            <p>{about}</p>
          </div>
          <ul>
            {endpoints.map(({ path, text, docs }) => (
              <li key={path}>
                <Link href={docs}>
                  <span>GET</span>
                  <code translate="no">{path.split(/(?<=\})(?=\/)/).map((part) => <span key={part}>{part}</span>)}</code>
                  <span>{text}</span>
                  <ArrowUpRight aria-hidden size={18} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

const FIRST_SEASON = 1999;
const CURRENT_SEASON = 2026; // Still being played, so its part of each bar is darker.
const seasonCount = CURRENT_SEASON - FIRST_SEASON + 1;
const position = (season: number) => `${((season - FIRST_SEASON) / seasonCount) * 100}%`;

const coverage = [
  { name: "Box scores", from: 1999, note: "Passing, rushing, receiving and defense." },
  { name: "Play-by-play", from: 1999, note: "Used for passer and receiver targets in signals." },
  { name: "Snap counts", from: 2013, note: "Before 2013, some appearances can be missing." },
];

const facts = [
  { name: "Positions", text: "Every position, including defense." },
  { name: "Weeks", text: "Regular season, weeks 1 to 18. No playoffs." },
  { name: "Refresh", text: `After games, not live. ${CURRENT_SEASON} is still in progress.` },
];

export function DataCoverage() {
  return (
    <section className={`page-width ${styles.section}`} id="coverage" aria-labelledby="coverage-title">
      <div className={styles.heading}>
        <h2 id="coverage-title">What’s in the data, <br />and what isn’t</h2>
        <p>
          Older seasons have fewer kinds of data. If there are no games to count,
          the average is null, not zero.
        </p>
      </div>
      <div className={styles.coverage}>
        <div aria-hidden className={styles.years}>
          <span>Seasons</span>
          <div>
            {[1999, 2006, 2013, 2020].map((year) => <span key={year} style={{ left: position(year) }}>{year}</span>)}
            <span style={{ right: 0 }}>{CURRENT_SEASON}</span>
          </div>
          <span>Good to know</span>
        </div>
        <ul>
          {coverage.map(({ name, from, note }) => (
            <li key={name}>
              <h3>{name}</h3>
              <span className={styles.seasons}>{from} to {CURRENT_SEASON}</span>
              <div aria-hidden>
                {from > FIRST_SEASON && <i data-kind="missing" style={{ width: position(from) }} />}
                <i />
                <i data-kind="current" style={{ width: `${100 / seasonCount}%` }} />
              </div>
              <p>{note}</p>
            </li>
          ))}
        </ul>
      </div>
      <dl className={styles.facts}>
        {facts.map(({ name, text }) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}
      </dl>
    </section>
  );
}

const questions = [
  { question: "Is it live data?", answer: "No. Stats arrive after games are played, and the league can correct them later." },
  { question: "Is it free?", answer: "Yes, for personal use. [Get a free API key] for 5,000 requests a month. You can try the playground without a key. Paid plans with commercial use and more requests are planned." },
  { question: "Does it give betting picks?", answer: "No. It shows what happened before a week. It doesn’t predict results or suggest bets." },
  { question: "Where does the data come from?", answer: "nflverse, a public collection of NFL data. The API uses its box scores, plays, snap counts and schedules." },
];

export function Questions() {
  return (
    <section className={`page-width ${styles.section} ${styles.questions}`} id="questions" aria-labelledby="questions-title">
      <h2 id="questions-title">Questions</h2>
      <div>
        {questions.map(({ question, answer }, index) => (
          <details key={question} open={index < 2}>
            <summary>{question}<Plus aria-hidden size={20} /><Minus aria-hidden size={20} /></summary>
            <p><RichText text={answer} /></p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function FinalCall() {
  return (
    <section className={styles.final} aria-labelledby="final-title">
      <DaySky className={styles.finalDaySky} />
      <div aria-hidden className={styles.finalSun}><Sun /></div>
      <svg aria-hidden="true" viewBox="0 0 1440 790">
        <g className={styles.finalSky}>
          <svg x={-330} y={20} width={1440} height={370}><NightSky /></svg>
          <Cloud x={1030} y={48} shape="small" />
          <Cloud x={690} y={150} shape="wide" />
          <Floodlight x={1288} y={178} />
          <Floodlight x={1026} y={364} scale={0.68} />
        </g>
        <g className={styles.finalWest}><WestStand y={329} /></g>
        <g className={styles.finalEast}><EastStand x={984} y={329} /></g>
        <g className={`mown ${styles.finalTurf}`}><Turf y={546} /></g>
        <g className={styles.finalPost}>
          <svg x={1100} y={286} width={160} height={260} viewBox="0 0 40 65" shapeRendering="crispEdges">
            <path fill="var(--goal-post-shade)" d="M2 0h1v42h-1ZM39 0h1v42h-1ZM2 44h38v1h-38ZM21 45h1v20h-1Z" />
            <path fill="var(--goal-post)" d="M0 0h2v42h-2ZM37 0h2v42h-2ZM0 42h40v2h-40ZM18 45h3v20h-3Z" />
          </svg>
        </g>
        <g className={styles.finalShadows}>
          <PlayerShadow x={628} y={701} scale={0.9} />
          <PlayerShadow x={814} y={701} scale={0.9} />
        </g>
        <g className={styles.finalTrail}><KickTrail x={822} y={338} /></g>
        <g className={styles.finalKick}>
          <Holder x={812} y={570} />
          <Kicker x={600} y={518} />
        </g>
        <g className={styles.finalBall}><Football x={1159} y={328} /></g>
      </svg>
      <div className={`page-width ${styles.finalCopy}`}>
        <h2 id="final-title">Ready, set, <br />request.</h2>
        <p>
          Try it in the playground without a key, then <Link href="/get-key">get a free API key</Link> to build.
        </p>
        <div className={styles.actions}>
          <Link className="action primary" href="/playground">Try the API</Link>
          <Link className="action secondary" href="/docs">Read the docs</Link>
          <a className={styles.star} href={githubUrl} target="_blank" rel="noreferrer">
            <Star aria-hidden size={18} /> Star on GitHub
          </a>
        </div>
      </div>
    </section>
  );
}
