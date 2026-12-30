import Link from "next/link";
import { EastStand, Floodlight, LoadedQuarterback, NightSky, PlayerShadow, Turf } from "../illustrations";
import styles from "./hero.module.css";

export default function Hero({ title, lead }: { title: string; lead: string }) {
  return (
    <section className={styles.hero}>
      <div aria-hidden className={styles.art}>
        <div className={styles.sky}><NightSky /></div>
        <div className={styles.light}><Floodlight scale={0.7} /></div>
        <div className={styles.stand}><EastStand /></div>
        <div className={styles.turf}><Turf /></div>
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
