"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Loader } from "lucide-react";
import CopyButton from "../copy-button";
import styles from "./get-key.module.css";

const support = "support@presnap.dev";

export default function KeyForm() {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  /** Whether the email caused the error. If the server did, the field stays as it is. */
  const [badEmail, setBadEmail] = useState(false);
  const [key, setKey] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const result = useRef<HTMLHeadingElement>(null);

  // The form is gone by now, so move keyboard and screen reader users to the key.
  useEffect(() => {
    if (key) result.current?.focus();
  }, [key]);

  function fail(text: string, email = false) {
    setError(text);
    setBadEmail(email);
    if (email) field.current?.focus();
  }

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    if (!field.current?.value.trim() || !field.current.validity.valid) return fail("Enter an email address, such as you@example.com.", true);
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setSending(true);
    setError("");
    setBadEmail(false);
    try {
      const response = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
        signal: AbortSignal.timeout(12_000),
      });
      const data = await response.json();
      if (response.ok) setKey(data.apiKey);
      else fail(data.detail, /EMAIL/.test(data.code));
    } catch {
      fail("We couldn’t reach the server. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  if (key) {
    return (
      <section className={styles.card} aria-labelledby="key-title">
        <h2 id="key-title" ref={result} tabIndex={-1}>Your API key</h2>
        <div className={styles.key}>
          <code translate="no">{key}</code>
          <CopyButton text={key} label="Copy API key" />
        </div>
        <p className={styles.warning}><strong>Save it now.</strong> We don’t keep a copy, so we can’t show it again.</p>
        <p>Keep it on your server, not in browser code. Next, make your first request with the <Link href="/docs/quickstart">Quickstart</Link>.</p>
      </section>
    );
  }

  // Shows the support address inside an error as a link.
  const [before, after] = error.split(support);
  return (
    <form className={styles.card} onSubmit={send} noValidate>
      <label htmlFor="email">Email</label>
      <input
        ref={field} id="email" name="email" type="email" autoComplete="email" maxLength={254} placeholder="you@example.com"
        aria-invalid={badEmail || undefined} aria-describedby={badEmail ? "email-error" : undefined}
      />
      {error && (
        <p id="email-error" role="alert" className={styles.error}>
          {before}{after !== undefined && <><a href={`mailto:${support}`}>{support}</a>{after}</>}
        </p>
      )}
      {/* A trap for bots. People and screen readers never meet it. */}
      <div aria-hidden className={styles.trap}>
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      {/* aria-disabled keeps the keyboard focus on the button while it sends. */}
      <button type="submit" aria-disabled={sending} className={styles.send}>
        {sending ? <><Loader aria-hidden size={17} /> Creating your key</> : "Get free API key"}
      </button>
      <p>By getting a key you agree to the <Link href="/terms">Terms of use</Link> and <Link href="/privacy">Privacy policy</Link>.</p>
    </form>
  );
}
