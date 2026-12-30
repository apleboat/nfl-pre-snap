"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";

export default function CopyButton({
  text,
  label,
  iconOnly,
  toast,
  children = "Copy",
}: {
  text: string;
  label: string;
  /** Hides the word "Copy" but keeps the feedback. */
  iconOnly?: boolean;
  /** Also shows this message at the bottom of the screen after a copy. */
  toast?: string;
  /** Replaces the word "Copy". */
  children?: React.ReactNode;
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
      data-copied={feedback === "Copied" || undefined}
      disabled={!text}
      onClick={copy}
    >
      {feedback === "Copied" ? <Check aria-hidden size={16} /> : <Copy aria-hidden size={16} />}
      {feedback || (!iconOnly && children)}
      {toast && feedback === "Copied" && (
        <span className="copy-toast">
          <Check aria-hidden size={18} /> {toast}
        </span>
      )}
    </button>
  );
}
