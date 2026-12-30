"use client";

import { useEffect, useRef, useState } from "react";
import { apiUrl } from "./requests";
import styles from "./site-footer.module.css";

const texts = { checking: "Checking status", up: "All systems normal", down: "API unavailable" };

/** Asks the engine once, when the footer comes near the screen. The engine's answer covers its database too. */
export default function SystemStatus() {
  const element = useRef<HTMLParagraphElement>(null);
  const [status, setStatus] = useState<keyof typeof texts>("checking");

  useEffect(() => {
    if (!element.current) return;
    let left = false;
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      let up = false;
      try {
        const response = await fetch(`${apiUrl}/actuator/health`, { cache: "no-store", signal: AbortSignal.timeout(5_000) });
        up = response.ok && (await response.json()).status === "UP";
      } catch {
        // No answer in time, or not from our engine
      }
      if (!left) setStatus(up ? "up" : "down");
    }, { rootMargin: "400px" });
    observer.observe(element.current);
    return () => {
      left = true;
      observer.disconnect();
    };
  }, []);

  if (!apiUrl) return null;
  return <p role="status" aria-live="polite" ref={element} className={styles.status} data-status={status}>{texts[status]}</p>;
}
