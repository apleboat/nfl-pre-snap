import { Football, ReleaseQuarterback, StrideReceiver } from "../illustrations";
import type { Choice } from "./url-state";
import styles from "./playground.module.css";

export function LoadingLine() {
  return (
    <span aria-hidden className={styles.progress}>
      <span className={styles.travel}><Football /></span>
    </span>
  );
}

function Trail({ steps, rise }: { steps: number; rise: number }) {
  return (
    <span className={styles.dots}>
      {Array.from({ length: steps - 1 }, (_, i) => {
        const t = (i + 1) / steps;
        return <i key={i} style={{ left: `${100 * t}%`, top: 10 * t - 4 * rise * t * (1 - t) }} />;
      })}
    </span>
  );
}

function Pass() {
  return (
    <div className={styles.field}>
      <ReleaseQuarterback scale={88 / 150} />
      <StrideReceiver scale={88 / 150} holdingBall={false} />
      <div className={styles.route}>
        <div className={styles.travel}>
          <div className={styles.trail}>
            <Trail steps={56} rise={30} />
            <Trail steps={22} rise={52} />
          </div>
          <Football />
        </div>
      </div>
    </div>
  );
}

function Columns({ count, season }: { count: number; season?: boolean }) {
  return (
    <div className={styles.columns} data-season={season}>
      <i />
      <div>
        {Array.from({ length: count }, (_, index) => (
          <small key={index}><i />{index + 1}</small>
        ))}
      </div>
    </div>
  );
}

function Rows({ similar = false }) {
  return (
    <div className={styles.rows} data-similar={similar}>
      {Array.from({ length: similar ? 7 : 5 }, (_, index) => (
        <div key={index}>
          <i />
          {similar && <i />}
          <span><i /><i /><i /></span>
        </div>
      ))}
    </div>
  );
}

export default function LoadingPanel({ choice: { feature, week } }: { choice: Choice }) {
  const count = feature === "replay" ? 18 : Math.max(1, week - 1);
  return (
    <div aria-hidden>
      <Pass />
      <div className={styles.placeholders}>
        {feature === "similar" ? <Rows similar /> : <Columns count={count} season={feature === "replay" || undefined} />}
        {feature === "matchup" && <Columns count={count} />}
        {(feature === "absence" || feature === "signals") && <Rows />}
      </div>
    </div>
  );
}
