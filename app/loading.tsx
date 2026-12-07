import styles from "./loading.module.css";

export default function Loading() {
  return (
    <main className={styles.loading} role="status" aria-live="polite">
      <span className={styles.mark} aria-hidden="true">س</span>
      <span className={styles.track} aria-hidden="true"><i /></span>
      <p>بنجهّز الصفحة…</p>
    </main>
  );
}
