import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  EastStand, Floodlight, LoadedQuarterback, Moon, NightSky, PlayerShadow, Turf,
} from "../illustrations";
import SiteFooter from "../site-footer";
import SiteNav from "../site-nav";
import Playground from "./playground";
import styles from "./playground.module.css";

export const metadata: Metadata = { title: "Playground | PRESNAP" };

/** Each piece is placed on its own, so the field can fill wide screens while the art keeps its size. */
function Stadium() {
  return (
    <div aria-hidden className={styles.stadium}>
      {/* The art is 1440px wide and repeats, so two copies cover larger screens. */}
      <div className={styles.sky}><NightSky /><NightSky /></div>
      <div className={styles.moon}><Moon scale={0.6} /></div>
      <div className={styles.light}><Floodlight scale={0.8} /></div>
      <div className={styles.stand}><EastStand /></div>
      <div className={styles.turf}><Turf /><Turf /></div>
      <div className={`page-width ${styles.quarterback}`}>
        <PlayerShadow />
        <LoadedQuarterback />
      </div>
    </div>
  );
}

export default function PlaygroundPage() {
  if (process.env.NODE_ENV !== "development") redirect("/");

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteNav />
      <main id="main" tabIndex={-1} className={styles.main}>
        <Stadium />
        <div className={`page-width ${styles.title}`}>
          <h1>Playground</h1>
          <p>Pick a player and a week. Copy the request when it looks right.</p>
        </div>
        {/* The URL is only known in the browser, so Next.js needs a boundary here. */}
        <Suspense>
          <Playground />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
