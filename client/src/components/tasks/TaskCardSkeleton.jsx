export default function TaskCardSkeleton() {
  return (
    <div className="team-card task-card--skeleton" aria-hidden="true">
      <div className="team-card-top">
        <span className="skeleton skeleton--role" />
        <span className="skeleton skeleton--role" />
      </div>
      <div className="team-card-copy">
        <span className="skeleton skeleton--card-title" />
        <span className="skeleton skeleton--card-line" />
        <span className="skeleton skeleton--card-line skeleton--card-line-short" />
      </div>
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
