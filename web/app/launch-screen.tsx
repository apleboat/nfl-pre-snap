"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import styles from "./launch.module.css";

export default function LaunchScreen({ children }: { children: ReactNode }) {
  const screen = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const viewport = screen.current!;
    const page = content.current!;
    // Transforms leave layout measurements unchanged, so fitting cannot trigger a resize loop.
    const fit = () => {
      const scale = Math.min(1, viewport.clientHeight / page.offsetHeight);
      page.style.transform = `scale(${scale})`;
    };
    const observer = new ResizeObserver(fit);
    observer.observe(viewport);
    observer.observe(page);
    fit();
    return () => observer.disconnect();
  }, []);

  return (
    <div id="top" className={`always-dark ${styles.screen}`} ref={screen}>
      <main id="main" tabIndex={-1} className={styles.launch} ref={content}>
        {children}
      </main>
    </div>
  );
}
