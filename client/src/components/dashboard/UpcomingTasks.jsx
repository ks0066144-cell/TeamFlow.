import { CalendarCheck2, CalendarClock } from "lucide-react";
import { Link } from "react-router-dom";

import Badge from "../Badge.jsx";
import EmptyState from "../EmptyState.jsx";
import { getDueLabel, getDueTone } from "../../utils/format.js";

export default function UpcomingTasks({ tasks = [] }) {
  return (
    <section className="panel upcoming-panel">
      <div className="panel-header">
        <div>
          <h2>Upcoming deadlines</h2>
          <p>Your next five assigned tasks</p>
        </div>
        {tasks.length > 0 && (
          <span className="panel-total">{tasks.length} due</span>
        )}
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          icon={CalendarCheck2}
          title="Your schedule is clear"
          description="Assigned tasks with due dates will show up here."
          compact
        />
      ) : (
        <ul className="task-list">
          {tasks.map((task) => (
            <li className="task-row" key={task.id ?? task._id}>
              <span
                className={`task-state task-state--${task.status}`}
                aria-label={`Status: ${task.status.replaceAll("_", " ")}`}
              />
              <div className="task-row-main">
                <Link
                  to={`/tasks/${task.id ?? task._id}`}
                  className="task-row-title task-row-link"
                >
                  {task.title}
                </Link>
                <p className="task-row-meta">
                  <span>{task.project?.name ?? "Project"}</span>
                  {task.team?.name && (
                    <>
                      <span className="meta-dot" aria-hidden="true" />
                      <span>{task.team.name}</span>
                    </>
                  )}
                </p>
              </div>
              <div className="task-row-side">
                <Badge value={task.priority} type="priority" />
                <span
                  className={`due-pill due-pill--${getDueTone(task.dueDate)}`}
                >
                  <CalendarClock size={14} />
                  {getDueLabel(task.dueDate)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
