import { Loader, Play } from "lucide-react";
import { Query } from "./code-tabs";
import styles from "./research.module.css";

export function RunButton({ running, onRun }: { running: boolean; onRun: () => void }) {
  return (
    // aria-disabled keeps keyboard focus on the button while it runs.
    <button
      type="button"
      className={`action primary ${styles.run}`}
      aria-disabled={running}
      onClick={running ? undefined : onRun}
    >
      {running ? (
        <><Loader aria-hidden size={14} className={styles.spin} /> Running</>
      ) : (
        <><Play aria-hidden size={12} fill="currentColor" /> Run</>
      )}
    </button>
  );
}

/** The request as text, with its button on the right: Run on the homepage, Copy in the playground. */
export default function RequestBar({ base, path, children }: { base?: string; path: string; children: React.ReactNode }) {
  const [route, query] = path.split("?");

  return (
    <div className={styles.requestBar}>
      <span className={styles.get}>GET</span>
      <code translate="no">
        {base}{base && <wbr />}{route}
        {query && <Query text={`?${query}`} />}
      </code>
      {children}
    </div>
  );
}
