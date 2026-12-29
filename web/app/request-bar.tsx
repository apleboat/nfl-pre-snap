import { Loader, Play } from "lucide-react";
import { Query } from "./code-tabs";
import styles from "./research.module.css";

export default function RequestBar({
  path,
  running,
  onRun,
}: {
  path: string;
  running: boolean;
  onRun: () => void;
}) {
  const [route, query] = path.split("?");

  return (
    <div className={styles.requestBar}>
      <span className={styles.get}>GET</span>
      <code translate="no">
        {route}
        {query && <Query text={`?${query}`} />}
      </code>
      {/* aria-disabled keeps keyboard focus on the button while it runs. */}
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
    </div>
  );
}
