"use client";

import Link from "next/link";
import { useState } from "react";
import CopyButton from "./copy-button";
import { apiUrl, requests } from "./requests";

const example = JSON.stringify(
  [
    {
      playerId: "00-0036963",
      name: "Amon-Ra St. Brown",
      position: "WR",
      team: "DET",
      receivingLogUrl: requests[1].path,
    },
  ],
  null,
  2,
);

export default function ApiPlayground({
  expanded = false,
}: {
  expanded?: boolean;
}) {
  const [selected, setSelected] = useState(0);
  const [body, setBody] = useState(example);
  const [status, setStatus] = useState("Example");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  async function runRequest() {
    if (!apiUrl) {
      setError("Set NEXT_PUBLIC_API_URL and restart the web app to run requests.");
      return;
    }

    setRunning(true);
    setError("");
    try {
      const response = await fetch(apiUrl + requests[selected].path, {
        signal: AbortSignal.timeout(10000),
      });
      const content = await response.text();
      setBody(
        response.headers.get("content-type")?.includes("json")
          ? JSON.stringify(JSON.parse(content), null, 2)
          : content,
      );
      setStatus(
        response.ok ? `${response.status} OK` : `HTTP ${response.status}`,
      );
      if (!response.ok) setError("Check the API response below and try again.");
    } catch (cause) {
      setStatus("Failed");
      setBody(selected === 0 ? example : "");
      setError(
        cause instanceof SyntaxError
          ? "The API returned invalid JSON. Check the response format and retry."
          : "Couldn’t reach the API. Check that the engine is running and retry.",
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className="playground" id="playground" aria-label="API playground">
      <div className="console-tabs" role="group" aria-label="Example requests">
        {requests.map((request, index) => (
          <button
            key={request.path}
            type="button"
            aria-pressed={selected === index}
            disabled={running}
            onClick={() => {
              if (index === selected) return;
              setError("");
              setSelected(index);
              setBody(index === 0 ? example : "");
              setStatus(index === 0 ? "Example" : "Ready");
            }}
          >
            {request.label}
          </button>
        ))}
        <Link href={expanded ? "/#playground" : "/playground"}>
          {expanded ? "← Home" : "Expand ↗"}
        </Link>
      </div>
      <div className="request">
        <span>GET</span>
        <code translate="no">{requests[selected].path}</code>
        <button
          className="action primary"
          type="button"
          onClick={runRequest}
          disabled={running}
        >
          <span aria-hidden="true">{running ? "…" : "▶"}</span>
          {running ? "Running…" : "Run request"}
        </button>
      </div>
      <div className="response-bar">
        <span>Response</span>
        <span
          className="response-status"
          role="status"
          data-error={!running && Boolean(error)}
        >
          <span aria-hidden="true">● </span>
          {running ? "Running…" : status}
        </span>
        <span className="response-copy">
          <CopyButton key={status} text={body} label="Copy response" />
        </span>
      </div>
      {error && <p className="request-error" role="alert">{error}</p>}
      {status === "Failed" && body && <p className="response-note">Showing the sample response.</p>}
      <pre className="response-code" aria-label="Response body" tabIndex={0}>
        {!body && (
          <span className="empty-response">
            {running
              ? "Waiting for the API…"
              : status === "Ready" || status === "Failed"
                ? "Run the request to see Amon-Ra St. Brown’s weekly receiving log."
                : "The API returned an empty response."}
          </span>
        )}
        <code translate="no">
          {body &&
            body.split("\n").map((line, index) => (
              <span className="code-line" key={index}>
                <span className="line-number" aria-hidden="true">
                  {index + 1}
                </span>
                <span>
                  {line
                    .split(/("(?:[^"\\]|\\.)*")/g)
                    .map((part, partIndex, parts) => (
                      <span
                        className={
                          partIndex % 2 &&
                          !parts[partIndex + 1]?.trimStart().startsWith(":")
                            ? "json-value"
                            : undefined
                        }
                        key={partIndex}
                      >
                        {part}
                      </span>
                    ))}
                </span>
              </span>
            ))}
        </code>
      </pre>
    </section>
  );
}
