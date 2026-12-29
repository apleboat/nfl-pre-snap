import styles from "./research.module.css";

const labels = { example: "Example", live: "Live", error: "Error" };

/** Says where the numbers came from: a saved response, the API, or nowhere. */
export default function StatusBadge({ tone, detail }: { tone: keyof typeof labels; detail?: string }) {
  return (
    <span className={styles.badge} data-tone={tone}>
      <span>{labels[tone]}{detail && <span className={styles.wide}>, {detail}</span>}</span>
    </span>
  );
}
