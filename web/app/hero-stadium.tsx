import {
  Cloud,
  DaySky,
  EastStand,
  Floodlight,
  Moon,
  NightSky,
  PlayerShadow,
  ReleaseQuarterback,
  StrideReceiver,
  Sun,
  TrailDefender,
  WestStand,
} from "./illustrations";
import styles from "./hero-stadium.module.css";

const box = (x: number, y: number, width: number, height: number) => `M${x} ${y}h${width}v${height}h-${width}Z`;

/** The upper deck, in 24px steps. The right side is the same drawing, mirrored by the CSS. */
const steps = Array.from({ length: 14 }, (_, index) => ({ x: index * 24, top: index * 20, end: 136 + index * 10 }));

/** Fans in three shades. The seed scatters them the same way on every render. */
const crowd = ["", "", ""];
steps.forEach(({ x, top, end }, step) => [0, 12].forEach((offset, half) => {
  for (let y = top + 11, row = 0; y < end - 6; y += 9, row++) {
    const column = step * 2 + half;
    const seed = (column * 73 + row * 151 + column * row * 29) % 17;
    if (seed < 10) crowd[seed < 5 ? 0 : seed < 8 ? 1 : 2] += box(x + offset, y, 5, 4);
  }
}));

const deck = [
  ["var(--deck)", steps.map(({ x, top, end }) => box(x, top, 24, end - top)).join("")],
  ["var(--deck-rim)", steps.map(({ x, top }) => box(x, top, 24, 4)).join("")],
  ["var(--deck-fan-1)", crowd[0]],
  ["var(--deck-fan-2)", crowd[1]],
  ["var(--deck-fan-3)", crowd[2]],
  ["var(--deck-front)", steps.map(({ x, end }) => box(x, end, 24, 14)).join("")],
  ["var(--deck-light)", steps.map(({ x, end }) => box(x + 3, end + 5, 6, 3) + box(x + 15, end + 5, 6, 3)).join("")],
];

function UpperDeck() {
  return (
    <svg width={336} height={290} viewBox="0 0 336 290" shapeRendering="crispEdges">
      {deck.map(([color, path]) => <path key={color} fill={color} d={path} />)}
    </svg>
  );
}

/**
 * The pass, as dashes from the throw to the catch. `drop` is how far a dash is below the top of the arc:
 * a share of the climb before the top, and of the fall after it.
 */
const TOP = 0.476;
const dashes = Array.from({ length: 100 }, (_, index) => {
  const along = index / 99;
  const falling = along >= TOP;
  const drop = (falling ? (along - TOP) / (1 - TOP) : (TOP - along) / TOP) ** 2;
  return { left: `${along * 100}%`, top: `round(${drop.toFixed(4)} * var(${falling ? "--fall" : "--climb"}), 1px)`, falling };
});

/**
 * The homepage stadium on screens 1200px and wider. Each side is pinned to its own edge at a fixed size, so a wider
 * screen shows more field instead of bigger pixels. Smaller screens use Stadium, which scales as one picture.
 */
export default function HeroStadium() {
  return (
    <div aria-hidden className={styles.stadium}>
      <DaySky className={styles.daySky} />
      <div className={styles.cloud}><Cloud shape="tall" /></div>
      <div className={styles.cloud} data-right><Cloud shape="small" /></div>
      <div className={styles.sun}><Sun /></div>
      <div className={styles.stars}><NightSky /></div>
      <div className={styles.stars} data-right><NightSky /></div>
      <div className={styles.moon}><Moon scale={0.75} /></div>
      {[undefined, true].map((right) => (
        <div key={String(right)}>
          <div className={styles.light} data-right={right}><Floodlight /></div>
          <div className={styles.smallLight} data-right={right}><Floodlight scale={0.68} /></div>
          <div className={styles.deck} data-right={right}><UpperDeck /></div>
          <div className={styles.stand} data-right={right}>{right ? <EastStand /> : <WestStand />}</div>
        </div>
      ))}
      <div className={styles.field} />
      {[undefined, true].map((right) => (
        <div key={String(right)}>
          <span className={styles.yards} data-right={right}>10</span>
          <span className={styles.yards} data-right={right} data-inner>20</span>
        </div>
      ))}
      <div className={styles.quarterback}><PlayerShadow /><ReleaseQuarterback /></div>
      <div className={styles.defender}><PlayerShadow /><TrailDefender /></div>
      <div className={styles.receiver}><PlayerShadow /><StrideReceiver /></div>
      <div className={styles.pass}>
        {dashes.map(({ left, top, falling }) => <i key={left} data-falling={falling || undefined} style={{ left, top }} />)}
      </div>
    </div>
  );
}
