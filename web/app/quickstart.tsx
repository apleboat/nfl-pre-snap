"use client";

import { useState } from "react";
import CodeTabs, { Code, samples } from "./code-tabs";
import CopyButton from "./copy-button";
import home from "./home.module.css";

const languages = [
  { id: "curl", label: "curl" },
  { id: "js", label: "JavaScript" },
  { id: "python", label: "Python" },
] as const;

const matchup = "/api/v1/players/00-0036963/matchup?season=2025&week=6";
const steps = [
  { title: "Find a player", detail: "Search by full or partial name.", path: "/api/v1/players?name=amon%20ra" },
  { title: "Get their matchup", detail: "Use the player ID, and pick a week.", path: matchup },
  { title: "Check what happened", detail: "Add includeActual to see the result.", path: `${matchup}&includeActual=true` },
];

export default function Quickstart() {
  const [language, setLanguage] = useState<(typeof languages)[number]["id"]>("curl");

  return (
    <section className={`page-width ${home.section}`} id="quickstart" aria-labelledby="quickstart-title">
      <div className={home.ruled}>
        <h2 id="quickstart-title">Quickstart</h2>
        <CodeTabs segmented label="Language" tabs={languages} value={language} onChange={setLanguage} />
      </div>
      <ol className={home.quicksteps}>
        {steps.map(({ title, detail, path }, index) => {
          const text = samples(path)[language];
          return (
            <li key={title}>
              <span aria-hidden className={home.number}>{index + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{detail}</p>
              </div>
              <div className={home.command}>
                <pre><Code text={text} language={language} /></pre>
                <CopyButton key={language} iconOnly text={text} label={`Copy code: ${title}`} toast="Command copied" />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
