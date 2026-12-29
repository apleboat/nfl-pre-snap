import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import SiteNav from "../site-nav";
import Playground from "./playground";
import styles from "./playground.module.css";

export const metadata: Metadata = { title: "Playground | PRESNAP" };

export default function PlaygroundPage() {
  if (process.env.NODE_ENV !== "development") redirect("/");

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteNav />
      <main id="main" tabIndex={-1} className={`page-width ${styles.main}`}>
        <div className={styles.title}>
          <h1>Playground</h1>
          <p>Pick a player and a week. Copy the request when it looks right.</p>
        </div>
        {/* The URL is only known in the browser, so Next.js needs a boundary here. */}
        <Suspense>
          <Playground />
        </Suspense>
      </main>
    </>
  );
}
