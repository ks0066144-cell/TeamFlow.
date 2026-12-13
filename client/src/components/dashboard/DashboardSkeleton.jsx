export default function DashboardSkeleton() {
  return (
    <div className="dashboard-skeleton" aria-busy="true" aria-live="polite">
      <div className="page-heading">
        <div className="skeleton-stack">
          <span className="skeleton skeleton--eyebrow" />
          <span className="skeleton skeleton--title" />
          <span className="skeleton skeleton--line" />
        </div>
        <span className="skeleton skeleton--button" />
      </div>

      <div className="stats-grid">
        {[0, 1, 2, 3].map((item) => (
          <div className="stat-card skeleton-card" key={item}>
            <span className="skeleton skeleton--icon" />
            <span className="skeleton skeleton--value" />
            <span className="skeleton skeleton--line" />
          </div>
        ))}
      </div>

      <div className="dashboard-grid dashboard-grid--main">
        <div className="panel skeleton-panel">
          <span className="skeleton skeleton--heading" />
          <div className="skeleton-chart">
            <span className="skeleton skeleton--donut" />
            <div className="skeleton-stack">
              {[0, 1, 2, 3].map((item) => (
                <span className="skeleton skeleton--line" key={item} />
              ))}
            </div>
          </div>
        </div>
        <div className="panel skeleton-panel">
          <span className="skeleton skeleton--heading" />
          {[0, 1, 2, 3, 4].map((item) => (
            <div className="skeleton-row" key={item}>
              <span className="skeleton skeleton--avatar" />
              <span className="skeleton skeleton--line" />
            </div>
          ))}
        </div>
      </div>

      <div className="dashboard-grid dashboard-grid--bottom">
        <div className="panel skeleton-panel">
          <span className="skeleton skeleton--heading" />
          {[0, 1, 2].map((item) => (
            <span className="skeleton skeleton--block" key={item} />
          ))}
        </div>
        <div className="panel skeleton-panel">
          <span className="skeleton skeleton--heading" />
          {[0, 1, 2, 3].map((item) => (
            <div className="skeleton-row" key={item}>
              <span className="skeleton skeleton--avatar" />
              <span className="skeleton skeleton--line" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
