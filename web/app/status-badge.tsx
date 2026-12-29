import styles from "./research.module.css";

const labels = { example: "Example", live: "Live", error: "Error" };

/** Says where the numbers came from: a saved response, the API, or nowhere. */
export default function StatusBadge({ tone }: { tone: keyof typeof labels }) {
  return <span className={styles.badge} data-tone={tone}>{labels[tone]}</span>;
}
