"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type FocusEvent, type MouseEvent, type PointerEvent } from "react";
import { ChevronDown, ChevronRight, Menu, X, type LucideIcon } from "lucide-react";
import GitHubIcon from "./github-icon";
import PresnapLogo from "./presnap-logo";
import { githubUrl, homePath } from "./requests";
import { pages, research } from "./site-links";
import styles from "./site-nav.module.css";

type MenuLink = { label: string; href: string; description: string; Icon?: LucideIcon };
type Item = { label: string; href: string } | { label: string; groups: { title?: string; links: MenuLink[] }[] };

const items: Item[] = [
  pages.playground,
  { label: "Research", groups: [{ links: research }] },
  pages.docs,
  {
    label: "Resources",
    groups: [
      { title: "Build", links: [pages.quickstart, pages.reference, pages.limits] },
      { title: "Data", links: [pages.coverage, pages.sources, pages.faq] },
      { title: "Project", links: [pages.changelog, pages.roadmap, pages.contributing] },
    ],
  },
];

/** How long a mouse rests on a menu before it opens, and how long it can be away before it closes, in milliseconds. */
const OPEN_DELAY = 120;
const CLOSE_DELAY = 250;

const followsLink = (event: MouseEvent) => (event.target as Element).closest("a") !== null;

export default function SiteNav() {
  const pathname = usePathname();
  const id = useId();
  const nav = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // A menu opened by hovering closes when the mouse leaves. One opened by a click stays.
  const hovered = useRef(false);
  // Following a link can scroll a menu's button under a mouse that hasn't moved. That isn't hovering.
  const followed = useRef({ x: -9, y: -9 });
  const [open, setOpen] = useState<string>();
  // Moving between open menus only swaps the links, without the opening motion.
  const [swapped, setSwapped] = useState(false);
  const [section, setSection] = useState<string>();

  function show(label?: string) {
    clearTimeout(timer.current);
    setSwapped(open !== undefined);
    setOpen(label);
  }

  function onEnter(event: PointerEvent, label: string) {
    if (event.pointerType !== "mouse") return;
    clearTimeout(timer.current);
    const { x, y } = followed.current;
    if (open === label || Math.hypot(event.clientX - x, event.clientY - y) < 2) return;
    timer.current = setTimeout(() => {
      if (!open) hovered.current = true;
      show(label);
    }, OPEN_DELAY);
  }

  function onLeave(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    clearTimeout(timer.current);
    if (open && hovered.current) timer.current = setTimeout(() => show(), CLOSE_DELAY);
  }

  function onClick(label: string) {
    // The mouse opens the menu just before the click, so that click keeps it open.
    const keep = open !== label || hovered.current;
    hovered.current = false;
    show(keep ? label : undefined);
  }

  function onBlur(event: FocusEvent, label: string) {
    const next = event.relatedTarget;
    // The other menu's button swaps the links itself.
    if (open === label && next && !event.currentTarget.contains(next) && !next.matches("[aria-controls]")) show();
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!open) return;
    const close = () => { clearTimeout(timer.current); setOpen(undefined); };
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      nav.current?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus();
      close();
    }
    function onPointerDown(event: globalThis.PointerEvent) {
      if (!nav.current?.contains(event.target as Node)) close();
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  // The full-screen menu has no place on wide screens, so turning a tablet closes it.
  useEffect(() => {
    const wide = matchMedia("(min-width: 961px)");
    const close = () => dialog.current?.close();
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  const current = (href: string) => (pathname === href ? "page" : undefined);
  const github = <a href={githubUrl} target="_blank" rel="noreferrer" aria-label="GitHub" className={styles.github}><GitHubIcon /></a>;
  const getKey = (style: string) => <Link href="/get-key" aria-current={current("/get-key")} className={`action ${style}`}>Get API key</Link>;

  const groups = (item: Extract<Item, { groups: unknown }>) => item.groups.map(({ title, links }) => (
    <div key={title ?? item.label} role="group" aria-label={title ?? item.label}>
      {title && <p>{title}</p>}
      {links.map(({ label, href, description, Icon }) => (
        <Link key={href} href={href} aria-current={current(href)}>
          {Icon && <Icon aria-hidden size={17} />}
          <span>{label} <small>{description}</small></span>
        </Link>
      ))}
    </div>
  ));

  return (
    <header className={styles.header} id="top">
      <div className={`page-width ${styles.bar}`}>
        <PresnapLogo href={homePath} />
        <nav ref={nav} aria-label="Main" className={styles.links}>
          {items.map((item) => "href" in item ? (
            <Link key={item.label} href={item.href} aria-current={current(item.href)}>{item.label}</Link>
          ) : (
            <div
              key={item.label}
              onPointerEnter={(event) => onEnter(event, item.label)}
              onPointerLeave={onLeave}
              onBlur={(event) => onBlur(event, item.label)}
            >
              <button
                type="button" aria-expanded={open === item.label} aria-controls={`${id}-${item.label}`}
                onClick={() => onClick(item.label)}
              >
                {item.label} <ChevronDown aria-hidden size={15} />
              </button>
              <div
                id={`${id}-${item.label}`} hidden={open !== item.label} className={styles.panel}
                data-swapped={swapped || undefined} onClick={(event) => {
                  if (!followsLink(event)) return;
                  followed.current = { x: event.clientX, y: event.clientY };
                  show();
                }}
              >
                <div data-groups={item.groups.length}>{groups(item)}</div>
              </div>
            </div>
          ))}
        </nav>
        <div className={styles.actions}>{github}{getKey("secondary")}</div>
        <button
          type="button" aria-label="Open menu" aria-haspopup="dialog" className={styles.toggle}
          onClick={() => { setSection(undefined); dialog.current?.showModal(); }}
        >
          <Menu aria-hidden size={24} />
        </button>
      </div>
      {/* A native dialog traps focus, closes on Escape and returns focus to the button. */}
      <dialog ref={dialog} aria-label="Menu" className={styles.menu} onClick={(event) => { if (followsLink(event)) dialog.current?.close(); }}>
        <div className={`page-width ${styles.bar}`}>
          <PresnapLogo href={homePath} />
          <button type="button" aria-label="Close menu" className={styles.toggle} onClick={() => dialog.current?.close()}>
            <X aria-hidden size={24} />
          </button>
        </div>
        <nav aria-label="Menu">
          <div className="page-width">
            {items.map((item) => "href" in item ? (
              <Link key={item.label} href={item.href} aria-current={current(item.href)} className={styles.row}>
                {item.label} <ChevronRight aria-hidden size={20} />
              </Link>
            ) : (
              <div key={item.label}>
                <button
                  type="button" aria-expanded={section === item.label} aria-controls={`${id}-phone-${item.label}`} className={styles.row}
                  onClick={() => setSection(section === item.label ? undefined : item.label)}
                >
                  {item.label} <ChevronDown aria-hidden size={20} />
                </button>
                <div id={`${id}-phone-${item.label}`} hidden={section !== item.label} className={styles.section}>{groups(item)}</div>
              </div>
            ))}
          </div>
        </nav>
        <div className={`page-width ${styles.actions}`}>{getKey("primary")}{github}</div>
      </dialog>
    </header>
  );
}
