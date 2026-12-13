import { CircleCheckBig, ListTodo } from "lucide-react";

import EmptyState from "../EmptyState.jsx";
import { formatStatus } from "../../utils/format.js";

const statusColors = {
  todo: "#94a3b8",
  in_progress: "#6366f1",
  in_review: "#f59e0b",
  completed: "#10b981",
};

const priorityColors = {
  low: "#94a3b8",
  medium: "#6366f1",
  high: "#f59e0b",
  urgent: "#ef4444",
};

const getStatusColor = (status) => statusColors[status] ?? "#94a3b8";
const getPriorityColor = (priority) => priorityColors[priority] ?? "#94a3b8";

export default function TaskOverview({
  statusBreakdown = [],
  priorityBreakdown = [],
  total = 0,
}) {
  if (total === 0) {
    return (
      <section className="panel task-overview">
        <div className="panel-header">
          <div>
            <h2>Task overview</h2>
            <p>Across all of your teams</p>
          </div>
        </div>
        <EmptyState
          icon={ListTodo}
          title="No tasks yet"
          description="Task activity will appear here once your team starts planning work."
          compact
        />
      </section>
    );
  }

  const visibleStatuses = statusBreakdown.filter((item) => item.count > 0);
  const statusPercentages = visibleStatuses.map(
    (item) => (item.count / total) * 100,
  );
  const segments = visibleStatuses.map((item, index) => {
    const start = statusPercentages
      .slice(0, index)
      .reduce((sum, value) => sum + value, 0);
    const end = start + statusPercentages[index];
    return `${getStatusColor(item.status)} ${start}% ${end}%`;
  });
  const donutBackground =
    segments.length > 0
      ? `conic-gradient(${segments.join(", ")})`
      : "conic-gradient(#e2e8f0 0% 100%)";
  const maxPriority = Math.max(
    ...priorityBreakdown.map((item) => item.count),
    1,
  );

  return (
    <section className="panel task-overview">
      <div className="panel-header">
        <div>
          <h2>Task overview</h2>
          <p>Across all of your teams</p>
        </div>
        <span className="panel-total">{total} total</span>
      </div>

      <div className="task-overview-main">
        <div
          className="donut"
          style={{ background: donutBackground }}
          role="img"
          aria-label={`${total} tasks across all statuses`}
        >
          <div className="donut-center">
            <strong>{total}</strong>
            <span>tasks</span>
          </div>
        </div>

        <ul className="status-legend">
          {statusBreakdown.map((item) => (
            <li key={item.status}>
              <span
                className="legend-dot"
                style={{ background: getStatusColor(item.status) }}
                aria-hidden="true"
              />
              <span className="legend-label">{formatStatus(item.status)}</span>
              <strong>{item.count}</strong>
              <span className="legend-share">
                {Math.round((item.count / total) * 100)}%
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="priority-section">
        <div className="subsection-heading">
          <CircleCheckBig size={16} />
          <span>Priority mix</span>
        </div>
        <div className="priority-list">
          {priorityBreakdown.map((item) => (
            <div className="priority-row" key={item.priority}>
              <div className="priority-label">
                <span
                  className="legend-dot"
                  style={{ background: getPriorityColor(item.priority) }}
                  aria-hidden="true"
                />
                <span>{formatStatus(item.priority)}</span>
                <strong>{item.count}</strong>
              </div>
              <div className="priority-track">
                <span
                  className="priority-fill"
                  style={{
                    width: `${(item.count / maxPriority) * 100}%`,
                    background: getPriorityColor(item.priority),
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
