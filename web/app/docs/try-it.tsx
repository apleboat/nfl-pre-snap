"use client";

import { useState } from "react";
import { Loader, Play } from "lucide-react";
import Dropdown from "../dropdown";
import { outline } from "../outline";
import { explain } from "../playground-client";
import { apiUrl } from "../requests";
import CodeBlock from "./code-block";
import type { Page } from "./content/types";
import { fillPath, requestCode } from "./request-code";
import styles from "./try-it.module.css";

type Answer = { status: string; body: string; full: string };
type Problem = { field?: string; text: string };

const names: Record<number, string> = {
  200: "OK", 400: "Bad Request", 401: "Unauthorized", 404: "Not Found", 429: "Too Many Requests", 500: "Internal Server Error",
  503: "Service Unavailable",
};

/** Which field an API message is about, and what to do there. The first match wins. */
const fixes: { message: RegExp; field: string; text: string }[] = [
  { message: /^Unknown player/, field: "playerId", text: "No player has this ID." },
  { message: /^Unknown teammate/, field: "without", text: "No player has this ID." },
  { message: /different player as the teammate/, field: "without", text: "Use a different player’s ID here." },
  { message: /No shared team/, field: "without", text: "They weren’t teammates in those games." },
  { message: /^includeActual needs/, field: "includeActual", text: "Choose a beforeWeek first." },
  { message: /^No schedule for season/, field: "season", text: "That season isn’t available." },
  { message: /^No regular-season schedule/, field: "week", text: "That season has no such week." },
  { message: /^No \d+ schedule for team/, field: "team", text: "That team has no games in that season." },
  { message: /beforeWeek must be/, field: "beforeWeek", text: "Choose a week from 1 to 18." },
  { message: /^Week must be/, field: "week", text: "Choose a week from 1 to 18." },
];

export default function TryIt({ path, fields, example }: NonNullable<Page["api"]>) {
  const [values, setValues] = useState<Record<string, string>>(
    () => Object.fromEntries(fields.map(({ name, value = "" }) => [name, value])),
  );
  const [sending, setSending] = useState(false);
  const [answer, setAnswer] = useState<Answer>();
  const [problem, setProblem] = useState<Problem>();
  const filled = fillPath(path, values);

  function change(name: string, value: string) {
    setValues({ ...values, [name]: value });
    if (problem?.field === name) setProblem(undefined);
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (sending) return;
    if (path.includes("{playerId}") && !values.playerId.trim()) {
      setProblem({ field: "playerId", text: "Enter a player ID." });
      return;
    }
    setSending(true);
    setProblem(undefined);
    try {
      if (!apiUrl) throw new Error("This page isn’t connected to an API yet.");
      const response = await fetch(`/api/playground/api/v1${filled}`, { signal: AbortSignal.timeout(10_000) });
      const data = JSON.parse(await response.text());
      setAnswer({
        status: `${response.status} ${names[response.status] ?? response.statusText}`.trim(),
        body: outline(data),
        full: JSON.stringify(data, null, 2),
      });
      const fix = !response.ok && fixes.find(({ message }) => message.test(data.detail ?? ""));
      // Team defense and Player stats call the week beforeWeek.
      if (fix) setProblem(fix.field === "week" && !fields.some(({ name }) => name === "week") ? { ...fix, field: "beforeWeek" } : fix);
    } catch (error) {
      setProblem({ text: apiUrl ? explain(error) : (error as Error).message });
    } finally {
      setSending(false);
    }
  }

  return (
    <section aria-label="Try it" className={styles.tryIt}>
      <form onSubmit={send} noValidate>
        <div className={styles.title}><h2>Try it</h2><span>No key needed here</span></div>
        <div className={styles.values}>
          {fields.map(({ name, options, toggle, placeholder }) => {
            const error = problem?.field === name ? problem.text : undefined;
            const errorId = error && `try-${name}-error`;
            return (
              <div key={name} data-bad={error ? true : undefined}>
                {options ? (
                  <Dropdown
                    label={name}
                    value={values[name] || "Any"}
                    options={options.map((option) => ({ id: option, label: option }))}
                    onChange={(value) => change(name, value === "Any" ? "" : value)}
                  />
                ) : toggle ? (
                  <div>
                    <label id={`try-${name}`} htmlFor={`try-${name}-switch`}>{name}</label>
                    <button
                      id={`try-${name}-switch`} type="button" role="switch" aria-checked={values[name] === "true"}
                      aria-labelledby={`try-${name}`} aria-describedby={errorId} className={styles.switch}
                      onClick={() => change(name, values[name] ? "" : "true")}
                    />
                  </div>
                ) : (
                  <div>
                    <label htmlFor={`try-${name}`}>{name}</label>
                    <input
                      id={`try-${name}`} type="text" autoComplete="off" spellCheck={false} placeholder={placeholder}
                      value={values[name]} aria-invalid={error ? true : undefined} aria-describedby={errorId}
                      onChange={(event) => change(name, event.target.value)}
                    />
                  </div>
                )}
                {error && <p id={errorId}>{error}</p>}
              </div>
            );
          })}
          {/* aria-disabled keeps the keyboard focus on the button while it sends. */}
          <button type="submit" aria-disabled={sending} className={styles.send}>
            {sending ? <><Loader aria-hidden size={17} /> Sending</> : <><Play aria-hidden size={12} fill="currentColor" /> Send request</>}
          </button>
          {problem && !problem.field && <p className={styles.problem}>{problem.text}</p>}
          <p role="status" className="sr-only">
            {sending ? "Sending" : problem ? problem.text : answer ? `The API answered ${answer.status}` : ""}
          </p>
        </div>
      </form>
      <CodeBlock code={requestCode(filled, { named: true, longest: 48 })} />
      {answer
        ? <CodeBlock status={answer.status} code={answer.body} copy={answer.full} />
        : <CodeBlock title="Example response" code={example} />}
    </section>
  );
}
