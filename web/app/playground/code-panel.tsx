"use client";

import { useState } from "react";
import StatusBadge from "../status-badge";
import CodeTabs, { Code, samples } from "../code-tabs";
import CopyButton from "../copy-button";
import { outline } from "../outline";
import { githubUrl } from "../requests";
import styles from "./playground.module.css";
import type { Feature } from "./url-state";

const tabs = [
  { id: "curl", label: "cURL" },
  { id: "js", label: "JavaScript" },
  { id: "python", label: "Python" },
] as const;

// Endpoints without a docs page link to their walkthrough in the repository.
export const docs: Record<Feature, { name: string; href: string }> = {
  similar: { name: "Similar matchups", href: `${githubUrl}/blob/main/doc/similar-matchups.md` },
  absence: { name: "Teammate absence", href: `${githubUrl}/blob/main/doc/teammate-absence.md` },
  stats: { name: "Stats", href: "/docs/api/player-stats" },
  matchup: { name: "Matchup", href: "/docs/api/matchup" },
  signals: { name: "Signals", href: `${githubUrl}/blob/main/doc/signals.md` },
  replay: { name: "Replay", href: `${githubUrl}/blob/main/doc/replay.md` },
};

export default function CodePanel({ path, body, data }: { path: string; body?: string; data?: unknown }) {
  const [language, setLanguage] = useState<(typeof tabs)[number]["id"]>("curl");
  const code = samples(path)[language];
  const json = body === undefined ? "" : outline(data);
  return (
    <section aria-label="Code" className={styles.code}>
      <div>
        <header>
          <CodeTabs label="Language" tabs={tabs} value={language} onChange={setLanguage} />
          <CopyButton
            key={`${language} ${path}`}
            text={code}
            label={`Copy ${tabs.find(({ id }) => id === language)!.label}`}
          />
        </header>
        <pre>
          <Code text={code} language={language} />
        </pre>
      </div>
      <div className={styles.json}>
        <header>
          <h3>Response</h3>
          {body !== undefined && <StatusBadge tone="live" />}
          {body !== undefined && <CopyButton key={path} text={body} label="Copy the full JSON" />}
        </header>
        {body === undefined ? (
          <div aria-hidden className={styles.responsePlaceholder} />
        ) : (
          <>
            <pre tabIndex={0} role="region" aria-label="JSON response, shortened">
              <Code text={json} language="json" />
            </pre>
            {json.includes("…") && <p>Long lists are shortened here. Copy gives you all of it.</p>}
          </>
        )}
      </div>
    </section>
  );
}
