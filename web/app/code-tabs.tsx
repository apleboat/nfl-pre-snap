import { Fragment } from "react";
import { publicApi } from "./requests";
import styles from "./research.module.css";

/** Copyable code for one request, such as "/api/v1/players?name=amon%20ra". */
export function samples(path: string) {
  const [route, query = ""] = path.split("?");
  const params = [...new URLSearchParams(query)]
    .map(([key, value]) => `"${key}": ${/^\d+$/.test(value) ? value : JSON.stringify(value)}`)
    .join(", ");

  return {
    curl: `curl "${publicApi}${path}" \\
  -H "X-API-Key: $PRESNAP_KEY"`,
    js: `const url = new URL(
  "${route}",
  "${publicApi}"
);
url.search = "${query}";
const res = await fetch(url, {
  headers: { "X-API-Key": process.env.PRESNAP_KEY },
});
const data = await res.json();`,
    python: `import os, requests
data = requests.get(
  "${publicApi}${route}",
  params={${params}},
  headers={"X-API-Key": os.environ["PRESNAP_KEY"]},
  timeout=10,
).json()`,
  };
}

/** A query string that wraps before "?" first, then before each "&". A closing quote stays attached. */
export function Query({ text }: { text: string }) {
  return (
    <span className={styles.query}>
      {text.split(/(?=[&"])/).map((part) => (
        <Fragment key={part}>
          {part.startsWith("&") && <wbr />}
          {part === '"' ? part : <span className={styles.green}>{part}</span>}
        </Fragment>
      ))}
    </span>
  );
}

// Each pattern captures the parts to color green, so split() puts them at odd positions.
const highlights = {
  curl: /(^curl|\?[^"]+"|(?=\/api))/,
  js: /("[^"]*")/,
  python: /("[^"]*")/,
  json: /(?<=": |^\s+)("(?:[^"\\]|\\.)*"|-?\d[^\s,]*|true|false|null)(?=,?$)/m,
};

export function Code({ text, language }: { text: string; language: keyof typeof highlights }) {
  return (
    <code translate="no" className={styles.code}>
      {text.split(highlights[language]).map((part, index) =>
        index % 2 === 0 ? part
          : !part ? <wbr key={index} />
          : part.startsWith("?") ? <Query key={index} text={part} />
          : <span key={index} className={styles.green}>{part}</span>,
      )}
    </code>
  );
}

export default function CodeTabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
  segmented,
}: {
  label: string;
  /** `short` replaces the label on phones. */
  tabs: readonly { id: T; label: string; short?: string }[];
  value: T;
  onChange: (id: T) => void;
  segmented?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className={segmented ? styles.segmented : styles.tabs}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          aria-pressed={tab.id === value}
          onClick={() => onChange(tab.id)}
        >
          {tab.short ? (
            <><span className={styles.wide}>{tab.label}</span><span className={styles.narrow}>{tab.short}</span></>
          ) : tab.label}
        </button>
      ))}
    </div>
  );
}
