export default function AdminLoading() {
  return <section className="workspace-page admin-page-loading" aria-busy="true" aria-label="جارٍ تحميل لوحة الإدارة">
    <div className="admin-loading-heading"><div><i /><i /></div><i /></div>
    <div className="admin-loading-metrics">{[0, 1, 2, 3].map((item) => <div key={item} className="admin-loading-card" />)}</div>
    <div className="admin-loading-panels"><div className="admin-loading-panel" /><div className="admin-loading-panel" /></div>
  </section>;
}
