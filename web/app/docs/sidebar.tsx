"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./docs.module.css";
import { findPage, type Tab } from "./nav";

export function PageLinks({ tab, pathname, onPick }: { tab: Tab; pathname: string; onPick?: () => void }) {
  return tab.groups.map(({ title, pages }) => (
    <nav key={title} aria-label={title} className={styles.links}>
      <h2>{title}</h2>
      {pages.map(({ name, href }) => (
        <Link prefetch={false} key={href} href={href} aria-current={href === pathname ? "page" : undefined} onClick={onPick}>{name}</Link>
      ))}
    </nav>
  ));
}

export default function Sidebar() {
  const pathname = usePathname();
  const tab = findPage(pathname)?.tab;
  // The changelog is a single page, so it has no menu.
  if (!tab || tab.id === "changelog") return null;
  return <div className={styles.sidebar}><PageLinks tab={tab} pathname={pathname} /></div>;
}
