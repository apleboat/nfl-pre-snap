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
      type="button"
      aria-label={feedback || label}
      aria-live="polite"
      disabled={!text}
      onClick={copy}
    >
      {feedback || "Copy"}
    </button>
  );
}
