"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronRight, Menu, Search, X } from "lucide-react";
import GitHubIcon from "../github-icon";
import PresnapLogo from "../presnap-logo";
import { githubUrl, homePath } from "../requests";
import { pages } from "../site-links";
import styles from "./docs-header.module.css";
import { findPage, tabHref, tabs } from "./nav";
import SearchDialog from "./search-dialog";
import { PageLinks } from "./sidebar";

const Brand = () => (
  <div className={styles.brand}>
    <PresnapLogo href={homePath} />
    <Link href="/docs">Docs</Link>
  </div>
);

/** ⌘K on Apple devices and Ctrl K on others. */
function useShortcut() {
  return useSyncExternalStore(() => () => {}, () => /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K", () => "⌘K");
}

export default function DocsHeader() {
  const pathname = usePathname();
  const page = findPage(pathname);
  const menu = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLDialogElement>(null);
  // The tab shown in the phone menu, which can differ from the open page's tab.
  const [menuTab, setMenuTab] = useState(tabs[0]);
  const shortcut = useShortcut();

  const openSearch = () => { if (!search.current?.open) search.current?.showModal(); };
  const closeMenu = () => menu.current?.close();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      event.preventDefault();
      openSearch();
    }
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  }, []);

  // The phone menu has no place on wide screens, so turning a tablet closes it.
  useEffect(() => {
    const wide = matchMedia("(min-width: 961px)");
    wide.addEventListener("change", closeMenu);
    return () => wide.removeEventListener("change", closeMenu);
  }, []);

  const searchIcon = (
    <button type="button" aria-label="Search the docs" aria-haspopup="dialog" onClick={openSearch}>
      <Search aria-hidden size={22} />
    </button>
  );

  return (
    <header className={styles.header}>
      <div className={styles.top}>
        <Brand />
        <button type="button" aria-haspopup="dialog" aria-keyshortcuts="Meta+K Control+K" className={styles.search} onClick={openSearch}>
          <Search aria-hidden size={17} /> Search the docs <kbd>{shortcut}</kbd>
        </button>
        <div className={styles.links}>
          <Link href={pages.playground.href}>{pages.playground.label}</Link>
          <a href={githubUrl} target="_blank" rel="noreferrer" aria-label="GitHub"><GitHubIcon /></a>
          <Link href="/get-key" className="action secondary">Get API key</Link>
        </div>
        <div className={styles.icons}>
          {searchIcon}
          <button
            type="button" aria-label="Open menu" aria-haspopup="dialog"
            onClick={() => { setMenuTab(page && page.tab.id !== "changelog" ? page.tab : tabs[0]); menu.current?.showModal(); }}
          >
            <Menu aria-hidden size={22} />
          </button>
        </div>
      </div>
      <nav aria-label="Docs sections" className={styles.tabs}>
        {tabs.map((tab) => (
          <Link key={tab.id} href={tabHref(tab)} aria-current={tab === page?.tab ? "true" : undefined}>{tab.label}</Link>
        ))}
      </nav>
      {page && <p className={styles.crumb}>{page.group} <ChevronRight aria-hidden size={14} /> <strong>{page.name}</strong></p>}

      {/* A native dialog traps focus, closes on Escape and returns focus to the button. */}
      <dialog ref={menu} aria-label="Docs menu" className={styles.menu}>
        <div className={styles.top}>
          <Brand />
          <div className={styles.icons}>
            {searchIcon}
            <button type="button" aria-label="Close menu" onClick={closeMenu}><X aria-hidden size={22} /></button>
          </div>
        </div>
        <div className={styles.menuPages}>
          <div className={styles.segments}>
            {tabs.map((tab) => tab.id === "changelog"
              ? <Link key={tab.id} href={tabHref(tab)} aria-current={tab === page?.tab ? "page" : undefined} onClick={closeMenu}>{tab.short}</Link>
              : <button key={tab.id} type="button" aria-pressed={tab === menuTab} onClick={() => setMenuTab(tab)}>{tab.short}</button>)}
          </div>
          <PageLinks tab={menuTab} pathname={pathname} onPick={closeMenu} />
        </div>
      </dialog>

      <SearchDialog ref={search} onOpenPage={closeMenu} />
    </header>
  );
}
