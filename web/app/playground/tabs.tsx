import type { KeyboardEvent, ReactNode } from "react";
import styles from "./playground.module.css";

/** Shows one of several panels. `id` links each tab to the panel, which needs the id `${id}-panel`. */
export default function Tabs({ id, label, tabs, value, onChange }: {
  id: string;
  label: string;
  tabs: ReactNode[];
  /** Index of the open tab. */
  value: number;
  onChange: (index: number) => void;
}) {
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = tabs.length - 1;
    const next = { ArrowLeft: value ? value - 1 : last, ArrowRight: value < last ? value + 1 : 0, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChange(next);
    (event.currentTarget.children[next] as HTMLElement).focus();
  }
  return (
    <div role="tablist" aria-label={label} className={styles.tabs} onKeyDown={onKeyDown}>
      {tabs.map((tab, index) => (
        <button
          key={index} type="button" role="tab" id={`${id}-${index}`} aria-controls={`${id}-panel`}
          aria-selected={index === value} tabIndex={index === value ? 0 : -1} onClick={() => onChange(index)}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}
