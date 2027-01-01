import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Football } from "./illustrations";
import styles from "./not-found.module.css";
import SiteFooter from "./site-footer";
import SiteNav from "./site-nav";

export const metadata: Metadata = { title: "Page not found | PRESNAP", alternates: { canonical: null }, openGraph: null };

export default function NotFound() {
  return (
    <>
      <SiteNav />
      <main id="main" tabIndex={-1} className={`page-width ${styles.main}`}>
        <div aria-hidden className={styles.ball}><Football /></div>
        <h1>Page not found</h1>
        <p>The address may be mistyped, or the page may have moved.</p>
        <div className={styles.actions}>
          <Link className="action primary" href="/">Go to homepage <ArrowRight aria-hidden size={16} /></Link>
          <Link className="action secondary" href="/docs">Read the docs</Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
