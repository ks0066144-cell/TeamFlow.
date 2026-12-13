export default function ProjectDetailSkeleton() {
  return (
    <div className="project-detail-page" aria-busy="true" aria-live="polite">
      <div className="team-detail-back">
        <span className="skeleton skeleton--back-link" />
      </div>

      <div className="team-hero team-hero--skeleton">
        <div className="team-hero-main">
          <span className="skeleton skeleton--team-mark-xl" />
          <div className="skeleton-stack">
            <span className="skeleton skeleton--title" />
            <span className="skeleton skeleton--line" />
            <span className="skeleton skeleton--line" />
          </div>
        </div>
        <span className="skeleton skeleton--button" />
      </div>

      <div className="project-detail-grid">
        <div className="panel">
          <span className="skeleton skeleton--heading" />
          <span className="skeleton skeleton--progress skeleton--progress-lg" />
          <span className="skeleton skeleton--card-line" />
          <span className="skeleton skeleton--card-line" />
        </div>

        <div className="team-detail-sidebar">
          <div className="panel">
            <span className="skeleton skeleton--heading" />
            {[0, 1, 2, 3].map((item) => (
              <div className="team-meta-row" key={item}>
                <span className="skeleton skeleton--card-meta" />
                <span className="skeleton skeleton--card-line" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
