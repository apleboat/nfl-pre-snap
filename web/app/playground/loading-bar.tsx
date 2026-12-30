import styles from "./playground.module.css";

/** Runs toward 90% while a request is out. When `done`, it runs to the end and fades. A new `key` restarts it. */
export default function LoadingBar({ done }: { done: boolean }) {
  return (
    <div aria-hidden className={styles.loadingBar} data-done={done || undefined}>
      <div><i /></div>
    </div>
  );
}
