import type { Metadata } from "next";
import { Suspense } from "react";
import {
  DaySky, EastStand, LoadedQuarterback, NightSky, PlayerShadow, Turf,
} from "../illustrations";
import SiteFooter from "../site-footer";
import SiteNav from "../site-nav";
import Playground from "./playground";
import styles from "./playground.module.css";

export const metadata: Metadata = {
  title: "Playground | PRESNAP",
  description: "Try every PRESNAP endpoint with real NFL data. Pick a player and a week to see stats, matchups and role changes.",
};

/** Each piece is placed on its own, so the field can fill wide screens while the art keeps its size. */
function Stadium() {
  return (
    <div aria-hidden className={styles.stadium}>
      <DaySky className={styles.daySky} />
      {/* The art is 1440px wide and repeats, so two copies cover larger screens. */}
      <div className={styles.sky}><NightSky /><NightSky /></div>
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

  return (
    <>
      <SiteNav />
      <main id="main" tabIndex={-1} className={styles.main}>
        <Stadium />
        <div className={`page-width ${styles.title}`}>
          <h1>Playground</h1>
          <p>Test every endpoint with real NFL data.</p>
        </div>
        {/* The URL is only known in the browser, so Next.js needs a boundary here. */}
        <Suspense fallback={<div aria-hidden className={styles.opening} />}>
          <Playground />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
