export default function ProjectCardSkeleton() {
  return (
    <div className="team-card project-card--skeleton" aria-hidden="true">
      <div className="team-card-top">
        <span className="skeleton skeleton--team-mark" />
        <span className="skeleton skeleton--role" />
      </div>
      <div className="team-card-copy">
        <span className="skeleton skeleton--card-title" />
        <span className="skeleton skeleton--card-line" />
        <span className="skeleton skeleton--card-line skeleton--card-line-short" />
      </div>
      <span className="skeleton skeleton--progress" />
      <div className="team-card-meta">
        <span className="skeleton skeleton--card-meta" />
        <span className="skeleton skeleton--card-meta" />
      </div>
      <div className="team-card-footer">
        <span className="skeleton skeleton--card-meta" />
        <span className="skeleton skeleton--card-meta" />
      </div>
    </div>
  );
}
