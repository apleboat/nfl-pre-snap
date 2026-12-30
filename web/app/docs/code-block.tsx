"use client";

import CodeTabs from "../code-tabs";
import CopyButton from "../copy-button";
import styles from "./blocks.module.css";
import { languages, type Language } from "./request-code";
import { useLanguage } from "./use-language";

// Whole-line comments, then text in quotes. A quoted name before ":" is a JSON key and stays neutral.
const parts = /(^[ \t]*(?:#|\/\/).*$)|("[^"]*"(?=\s*:))|("[^"]*")/gm;

function Highlighted({ text }: { text: string }) {
  // split() returns the plain text and the three groups in turn.
  return text.split(parts).map((part, index) =>
    !part ? null
      : index % 4 === 1 ? <span key={index} className={styles.comment}>{part}</span>
      : index % 4 === 3 ? <span key={index} className={styles.string}>{part}</span>
      : part);
}

/** Lets the keyboard scroll the code, only when it doesn’t fit its box. */
function scrollable(box: HTMLPreElement | null) {
  if (box && (box.scrollWidth > box.clientWidth || box.scrollHeight > box.clientHeight)) box.tabIndex = 0;
}

export default function CodeBlock({ code, title, status, copy, flush }: {
  /** One text, or one for each language that has it. */
  code: string | Partial<Record<Language, string>>;
  title?: string;
  /** Such as "200 OK". */
  status?: string;
  /** Copied instead of the code on screen. */
  copy?: string;
  /** No border, for use inside another card. */
  flush?: boolean;
}) {
  const [language, setLanguage] = useLanguage();
  const tabs = typeof code === "string" ? [] : languages.filter((each) => code[each]);
  const shown = tabs.includes(language) ? language : tabs[0];
  const text = typeof code === "string" ? code : code[shown]!;
  const name = status ? `${status} response` : title ?? shown;

  return (
    <div className={styles.code} data-flush={flush || undefined}>
      <div className={styles.bar}>
        {tabs.length
          ? <CodeTabs label="Language" tabs={tabs.map((id) => ({ id, label: id }))} value={shown} onChange={setLanguage} />
          : status
            ? <p className={styles.status} data-bad={/^2/.test(status) ? undefined : true}>{status}</p>
            : <p>{title}</p>}
        <CopyButton key={text} text={copy ?? text} label={`Copy ${name}`}><span className={styles.wide}>Copy</span></CopyButton>
      </div>
      <pre key={text} ref={scrollable} translate="no" aria-label={name}><code><Highlighted text={text} /></code></pre>
    </div>
  );
}
