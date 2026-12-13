export default function NotificationSkeleton() {
  return (
    <div aria-hidden="true">
      {[0, 1, 2, 3, 4].map((item) => (
        <div className="notification-row notification-row--skeleton" key={item}>
          <span className="skeleton skeleton--avatar skeleton--avatar-lg" />
          <div className="skeleton-stack">
            <span className="skeleton skeleton--card-line" />
            <span className="skeleton skeleton--card-line skeleton--card-line-short" />
          </div>
          <span className="skeleton skeleton--card-meta" />
        </div>
      ))}
    </div>
  );
}
