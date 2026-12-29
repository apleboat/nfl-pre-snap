"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import CodeTabs, { Code, samples } from "../code-tabs";
import CopyButton from "../copy-button";
import { githubUrl } from "../requests";
import styles from "./playground.module.css";
import type { Feature } from "./url-state";

const tabs = [
  { id: "curl", label: "curl" },
  { id: "js", label: "JavaScript" },
  { id: "python", label: "Python" },
] as const;

// Until the docs page covers these three, their docs are the files in the repository.
const docs: Record<Feature, { name: string; href: string }> = {
  stats: { name: "Stats", href: "/docs#trends" },
  matchup: { name: "Matchup", href: `${githubUrl}/blob/main/doc/matchups.md` },
  signals: { name: "Signals", href: `${githubUrl}/blob/main/doc/signals.md` },
  replay: { name: "Replay", href: `${githubUrl}/blob/main/doc/replay.md` },
};

/** Prints JSON with long parts cut to "…", because a full answer can run to thousands of lines. */
export function outline(value: unknown, indent = ""): string {
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (!value.some((item) => typeof item === "object" && item)) return JSON.stringify(value).replaceAll(",", ", ");
    const more = value.length > 1 ? `,\n${inner}… ${value.length - 1} more` : "";
    return `[\n${inner}${outline(value[0], inner)}${more}\n${indent}]`;
  }
  if (typeof value !== "object" || !value) return JSON.stringify(value);
  const lines = Object.entries(value).map(([key, item]) =>
    `${inner}${JSON.stringify(key)}: ${key === "boxScore" && item ? "{ … }" : outline(item, inner)}`);
  return lines.length ? `{\n${lines.join(",\n")}\n${indent}}` : "{}";
}

export default function CodePanel({ feature, path, body, data }: {
  feature: Feature;
  path: string;
  body?: string;
  data?: unknown;
}) {
  const [language, setLanguage] = useState<(typeof tabs)[number]["id"]>("curl");
  const code = samples(path)[language];
  const json = outline(data);
  const { name, href } = docs[feature];
  const link = <>Read the {name} docs <ArrowRight aria-hidden size={16} /></>;

  return (
    <section aria-label="Code" className={styles.code}>
      <div>
        <header>
          <CodeTabs label="Language" tabs={tabs} value={language} onChange={setLanguage} />
          <CopyButton key={`${language} ${path}`} text={code} label={`Copy ${tabs.find(({ id }) => id === language)!.label}`} />
        </header>
        <pre><Code text={code} language={language} /></pre>
      </div>
      <p className={styles.docs}>
        The docs explain the fields in this response.
        {href.startsWith("/") ? <Link href={href}>{link}</Link> : <a href={href} target="_blank" rel="noreferrer">{link}</a>}
      </p>
      <div className={styles.json}>
        <header>
          <h2>JSON response</h2>
          {body !== undefined && <CopyButton key={path} text={body} label="Copy the full JSON" />}
        </header>
        {body === undefined ? <p>The response shows up here once the request works.</p> : (
          <>
            <pre tabIndex={0} role="region" aria-label="JSON response, shortened"><Code text={json} language="json" /></pre>
            {json.includes("…") && <p>Long lists are shortened here. Copy gives you all of it.</p>}
          </>
        )}
      </div>
    </section>
  );
}
