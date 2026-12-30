"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { ChevronRight, Menu, X } from "lucide-react";
import GitHubIcon from "./github-icon";
import PresnapLogo from "./presnap-logo";
import { githubUrl, homePath } from "./requests";
import styles from "./site-nav.module.css";

const pages = [
  { href: "/playground", label: "Playground" },
  { href: "/docs", label: "Docs" },
];

export default function SiteNav() {
  const pathname = usePathname();
  const menu = useRef<HTMLDialogElement>(null);

  const links = (icon?: React.ReactNode) =>
    pages.map(({ href, label }) => (
      <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
        {label}{icon}
      </Link>
    ));

  return (
    <header className={styles.header} id="top">
      <div className={`page-width ${styles.bar}`}>
        <PresnapLogo href={homePath} />
        <nav aria-label="Main">
          {links()}
          <a href={githubUrl} target="_blank" rel="noreferrer" className={styles.github}><GitHubIcon /> GitHub</a>
        </nav>
        <button type="button" aria-label="Open menu" aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>
          <Menu aria-hidden size={24} />
        </button>
      </div>
      {/* A native dialog traps focus, closes on Escape and returns focus to the button. */}
      <dialog ref={menu} aria-label="Menu" className={styles.menu}>
        <div className={`page-width ${styles.bar}`}>
          <PresnapLogo href={homePath} />
          <button type="button" aria-label="Close menu" onClick={() => menu.current?.close()}>
            <X aria-hidden size={24} />
          </button>
        </div>
        <nav aria-label="Menu" className="page-width">
          {links(<ChevronRight aria-hidden size={20} />)}
          <Link href="/playground" className="action">Try the API</Link>
          <a href={githubUrl} target="_blank" rel="noreferrer" className="action secondary"><GitHubIcon /> GitHub</a>
        </nav>
      </dialog>
    </header>
  );
}
