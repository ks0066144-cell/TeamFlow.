export default function StatCard({ label, value, detail, icon: Icon, tone }) {
  return (
    <article className={`stat-card stat-card--${tone}`}>
      <div className="stat-card-head">
        <span className="stat-card-icon" aria-hidden="true">
          <Icon size={19} strokeWidth={2.1} />
        </span>
        <span className="stat-card-label">{label}</span>
      </div>
      <div className="stat-card-value">{value}</div>
      <p className="stat-card-detail">{detail}</p>
    </article>
  );
}
