import Link from "next/link";
import { Cloud, DaySky, EastStand, Floodlight, LoadedQuarterback, NightSky, PlayerShadow, Sun, Turf } from "../illustrations";
import styles from "./hero.module.css";

export default function Hero({ title, lead }: { title: string; lead: string }) {
  return (
    <section className={styles.hero}>
      <div aria-hidden className={styles.art}>
        <DaySky className={styles.daySky} />
        <div className={styles.cloud}><Cloud shape="small" /></div>
        <div className={styles.sun}><Sun /></div>
        <div className={styles.sky}><NightSky /></div>
        <div className={styles.light}><Floodlight scale={0.7} /></div>
        <div className={styles.stand}><EastStand /></div>
        <div className={`mown ${styles.turf}`}><Turf /></div>
        <div className={styles.shadow}><PlayerShadow /></div>
        <div className={styles.quarterback}><LoadedQuarterback /></div>
      </div>
      <div className={styles.words}>
        <h1>{title}</h1>
        <p>{lead}</p>
      </div>
      <div className={styles.actions}>
        <Link href="/docs/quickstart">Start here</Link>
        <Link href="/docs/api/search-players">API reference</Link>
      </div>
    </section>
  );
}
