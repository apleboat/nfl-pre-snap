import type { ReactNode } from "react";
import SiteFooter from "../site-footer";
import DocsHeader from "./docs-header";
import styles from "./docs.module.css";
import Sidebar from "./sidebar";

/** The frame around every docs page. It stays in place while the page inside it changes. */
export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <DocsHeader />
      <div className={styles.frame}>
        <Sidebar />
        {children}
      </div>
      <SiteFooter />
    </>
  );
}
