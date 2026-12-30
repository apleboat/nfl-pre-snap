"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { findEntries, type Entry } from "./find-entries";
import { showHeading } from "./objects";
import styles from "./search-dialog.module.css";

/** Loads every page's words the first time search opens, so other visitors don't download them. */
async function loadEntries(): Promise<Entry[]> {
  const [{ content }, { blockToMarkdown, plainBlocks }, { findPage, headingId }] =
    await Promise.all([import("./content"), import("./markdown"), import("./nav")]);

  return Object.entries(content).flatMap(([href, page]) => {
    const name = findPage(href)!.name;
    const entries: Entry[] = [{ href, page: name, heading: "", text: `${page.title} ${page.lead} ${page.api?.path ?? ""}` }];
    for (const block of plainBlocks(page.blocks)) {
      const heading = block.type === "section" ? block.title : block.type === "changes" ? block.date : "";
      if (heading) entries.push({ href: `${href}#${headingId(heading)}`, page: name, heading, text: "" });
      entries.at(-1)!.text += ` ${blockToMarkdown(block)}`;
    }
    return entries;
  });
}

/** Arrow keys move through the results, Enter opens one and Escape closes. */
export default function SearchDialog({ ref, onOpenPage }: {
  ref: React.RefObject<HTMLDialogElement | null>;
  onOpenPage: () => void;
}) {
  const router = useRouter();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const results = findEntries(entries, query);

  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function open(entry: Entry) {
    ref.current?.close();
    onOpenPage();
    router.push(entry.href);
    dispatchEvent(new CustomEvent(showHeading, { detail: entry.href.split("#")[1] }));
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (!results.length || event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown") setActive((active + 1) % results.length);
    else if (event.key === "ArrowUp") setActive((active - 1 + results.length) % results.length);
    else if (event.key === "Enter") open(results[active]);
    else return;
    event.preventDefault();
  }

  return (
    <dialog
      ref={ref} aria-label="Search the docs" className={styles.dialog}
      onClose={() => { setQuery(""); setActive(0); }}
      // The dialog has no padding, so a click on the dialog itself is a click outside its box.
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
    >
      <div>
        <div className={styles.box}>
          <Search aria-hidden size={19} />
          <input
            type="text" role="combobox" aria-label="Search the docs" aria-expanded aria-controls="docs-results" aria-autocomplete="list"
            aria-activedescendant={results.length ? `docs-result-${active}` : undefined}
            autoFocus autoComplete="off" spellCheck={false} placeholder="Search the docs"
            onFocus={() => { if (!entries.length) loadEntries().then(setEntries); }}
            value={query} onChange={(event) => { setQuery(event.target.value); setActive(0); }} onKeyDown={onKeyDown}
          />
          <button type="button" aria-label="Close search" onClick={() => ref.current?.close()}><X aria-hidden size={20} /></button>
        </div>
        <ul ref={list} id="docs-results" role="listbox" aria-label="Results">
          {results.map((entry, index) => (
            <li
              key={entry.href} id={`docs-result-${index}`} role="option" aria-selected={index === active}
              onMouseMove={() => { if (index !== active) setActive(index); }} onClick={() => open(entry)}
            >
              <span>{entry.heading || entry.page}</span>{entry.heading && <small>{entry.page}</small>}
            </li>
          ))}
        </ul>
        {entries.length > 0 && !results.length && <p>Nothing matches “{query.trim()}”. Try fewer or shorter words.</p>}
        <p role="status" className="sr-only">{query && `${results.length} ${results.length === 1 ? "result" : "results"}`}</p>
      </div>
    </dialog>
  );
}
