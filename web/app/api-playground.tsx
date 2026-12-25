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

  async function runRequest() {
    if (!apiUrl) {
      setStatus("Set NEXT_PUBLIC_API_URL to run requests.");
      return;
    }

    setRunning(true);
    setStatus("Running…");
    setBody("");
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
    } catch {
      setStatus("Request failed. Check the engine connection.");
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
              setSelected(index);
              setBody(index === 0 ? example : "");
              setStatus(index === 0 ? "Example" : "Ready");
            }}
          >
            {request.label}
          </button>
        ))}
        <Link href={expanded ? "/#playground" : "/playground"}>
          {expanded ? "← Home" : "Playground ↗"}
        </Link>
      </div>
      <div className="request">
        <span>GET</span>
        <code>{requests[selected].path}</code>
        <button
          className="action primary"
          type="button"
          onClick={runRequest}
          disabled={running}
        >
          ▷ Run request
        </button>
      </div>
      <div className="response-bar">
        <span>Response</span>
        <span
          className="response-status"
          role="status"
          data-error={
            status.startsWith("HTTP") || status.startsWith("Request failed")
          }
        >
          <span aria-hidden="true">● </span>
          {status}
        </span>
        <span className="response-copy">
          JSON / <CopyButton key={status} text={body} label="Copy response" />
        </span>
      </div>
      <pre className="response-code" aria-label="Response body" tabIndex={0}>
        <code>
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
