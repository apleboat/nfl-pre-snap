import type { Metadata } from "next";
import Link from "next/link";
import SiteFooter from "../site-footer";
import SiteNav from "../site-nav";
import styles from "./get-key.module.css";
import KeyForm from "./key-form";

export const metadata: Metadata = {
  title: "Get a free API key | PRESNAP",
  description: "Get a free Starter key for the PRESNAP API.",
};

export default function GetKeyPage() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteNav />
      <main id="main" tabIndex={-1} className={`page-width ${styles.main}`}>
        <div className={styles.intro}>
          <h1>Get a free API key</h1>
          <p>The Starter plan is free for personal use. All you need is an email address.</p>
        </div>
        <KeyForm />
        <dl className={styles.facts}>
          <div><dt>Each month</dt><dd>5,000 requests</dd></div>
          <div><dt>Each minute</dt><dd>60 requests</dd></div>
          <div><dt>Price</dt><dd>$0</dd></div>
        </dl>
        <p className={styles.more}>
          Building something commercial? See the plans in the <Link href="/faq#is-presnap-free">FAQ</Link>.
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
