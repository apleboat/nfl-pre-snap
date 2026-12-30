"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ChevronRight } from "lucide-react";
import { headingId } from "./nav";
import styles from "./objects.module.css";

type Item = { name: string; where: ReactNode; count: number; fields: ReactNode };

/** Search sends the heading's id with this event. Its result can be on the page that is already open. */
export const showHeading = "docs-show-heading";

/** Rows that open and close. A closed row keeps its fields on the page, so the browser's own search still finds them. */
export default function Objects({ items }: { items: Item[] }) {
  const [open, setOpen] = useState([items[0].name]);
  /** The row a link asked for. A new object each time, so the same link works twice. */
  const [target, setTarget] = useState<{ name: string }>();
  const root = useRef<HTMLDivElement>(null);
  const all = open.length === items.length;

  useEffect(() => {
    const box = root.current!;
    const add = (name: string) => setOpen((names) => names.includes(name) ? names : [...names, name]);

    function show(id: string) {
      const item = items.find(({ name }) => headingId(name) === id);
      if (!item) return;
      add(item.name);
      setTarget({ name: item.name });
    }
    const onHash = () => show(location.hash.slice(1));
    // A link to the current #address changes nothing, so the browser sends no hashchange.
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.('a[href^="#"]');
      if (link) show(link.getAttribute("href")!.slice(1));
    };
    const onShow = (event: Event) => show((event as CustomEvent<string>).detail);
    // The browser found a word in a closed row and is about to scroll to it, so the row has to be open right away.
    const onFound = (event: Event) => flushSync(() => add((event.target as HTMLElement).dataset.panel!));

    onHash();
    addEventListener("hashchange", onHash);
    addEventListener(showHeading, onShow);
    document.addEventListener("click", onClick);
    box.addEventListener("beforematch", onFound);
    return () => {
      removeEventListener("hashchange", onHash);
      removeEventListener(showHeading, onShow);
      document.removeEventListener("click", onClick);
      box.removeEventListener("beforematch", onFound);
    };
  }, [items]);

  // Scrolls after the row has opened. Before that, the last rows are too close to the end of the page.
  useEffect(() => {
    if (target) document.getElementById(headingId(target.name))?.scrollIntoView();
  }, [target]);

  return (
    <div ref={root} className={styles.objects}>
      <div className={styles.bar}>
        <p>{items.length} objects</p>
        <button type="button" onClick={() => setOpen(all ? [] : items.map(({ name }) => name))}>{all ? "Close all" : "Open all"}</button>
      </div>
      {items.map(({ name, where, count, fields }) => {
        const id = headingId(name);
        const shown = open.includes(name);
        return (
          <div key={name} className={styles.object}>
            <h2 id={id}>
              <button
                type="button" aria-expanded={shown} aria-controls={`${id}-fields`}
                onClick={() => setOpen(shown ? open.filter((each) => each !== name) : [...open, name])}
              >
                <ChevronRight aria-hidden size={16} />
                <span><strong>{name}</strong> <span>{where}</span></span>{" "}
                <small>{count} fields</small>
              </button>
            </h2>
            <div
              id={`${id}-fields`} data-panel={name} data-closed={!shown || undefined} className={styles.panel}
              // React writes any value of `hidden` as plain hidden, which the browser's search skips.
              ref={(panel) => {
                if (shown) panel?.removeAttribute("hidden");
                else panel?.setAttribute("hidden", "until-found");
              }}
            >
              <div>{fields}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
