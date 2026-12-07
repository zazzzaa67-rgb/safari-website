import styles from "./loading.module.css";

export default function Loading() {
  return (
    <main className={styles.loading} role="status" aria-live="polite" aria-busy="true">
      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.mark} aria-hidden="true">س</span>
          <span><strong>سفاري</strong><small>رحلتك تبدأ بثقة</small></span>
        </div>
        <div className={styles.navPlaceholders} aria-hidden="true"><i /><i /><i /><i /></div>
        <span className={styles.headerAction} aria-hidden="true" />
      </header>

      <section className={styles.hero} aria-label="جاري تجهيز الصفحة">
        <div className={styles.heroCopy}>
          <span className={styles.eyebrow}><i /> مساحة سفر بروح عربية</span>
          <h1>رحلتك تبدأ<br /><em>بخطوة مطمئنة</em></h1>
          <span className={styles.copyLine} />
          <span className={styles.copyLineShort} />
          <div className={styles.heroFooter}>
            <span className={styles.loadingPulse}><i /> بنجهّز الصفحة</span>
            <span className={styles.progress}><i /></span>
          </div>
        </div>
        <div className={styles.artwork} aria-hidden="true">
          <span className={styles.orbit} />
          <span className={styles.compass}>✦</span>
          <span className={styles.arch} />
          <span className={styles.artCaption}>سفاري <i /> نرتّب لك الطريق</span>
        </div>
      </section>

      <section className={styles.preview} aria-hidden="true">
        <div><span className={styles.previewEyebrow} /><span className={styles.previewTitle} /></div>
        <div className={styles.cards}><i /><i /><i /></div>
      </section>
    </main>
  );
}
