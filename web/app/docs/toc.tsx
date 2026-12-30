"use client";

import { useEffect, useState } from "react";
import styles from "./docs.module.css";
import { headingId } from "./nav";

/** "On this page". Marks the last heading that has passed the top of the window. */
export default function Toc({ headings }: { headings: string[] }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    function update() {
      const { scrollHeight, clientHeight, scrollTop } = document.documentElement;
      // The last sections can be too short to reach the top, so the end of the article counts too.
      const passed = headings.filter((title) => (document.getElementById(headingId(title))?.getBoundingClientRect().top ?? Infinity) < 140);
      const atEnd = scrollTop > 0 && scrollTop + clientHeight >= scrollHeight - 2;
      setActive(atEnd ? headings.length - 1 : Math.max(0, passed.length - 1));
    }
    update();
    addEventListener("scroll", update, { passive: true });
    return () => removeEventListener("scroll", update);
  }, [headings]);

  return (
    <nav aria-label="On this page" className={styles.toc}>
      <h2>On this page</h2>
      <ul>
        {headings.map((title, index) => (
          <li key={title}><a href={`#${headingId(title)}`} aria-current={index === active ? "location" : undefined}>{title}</a></li>
        ))}
      </ul>
    </nav>
  );
}
