"use client";

import { useEffect, useState } from "react";

export default function CopyButton({
  text,
  label,
}: {
  text: string;
  label: string;
}) {
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(""), 2000);
    return () => clearTimeout(timer);
  }, [feedback]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback("Copied");
    } catch {
      setFeedback("Copy failed");
    }
  }

  return (
    <button
      className="copy-button"
      type="button"
      aria-label={feedback || label}
      aria-live="polite"
      disabled={!text}
      onClick={copy}
    >
      <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="5" y="5" width="9" height="9" rx="1.5" />
        <path d="M10.5 3V2.5a1 1 0 0 0-1-1h-7a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1H3" />
      </svg>
      {feedback || "Copy"}
    </button>
  );
}
