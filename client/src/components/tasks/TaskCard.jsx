import { ArrowUpRight, CalendarDays, FolderKanban, MessageSquare, UserRound } from "lucide-react";
import { Link } from "react-router-dom";

import Avatar from "../Avatar.jsx";
import Badge from "../Badge.jsx";
import { formatDate, getDueLabel } from "../../utils/format.js";

const plural = (count, singular, pluralForm = `${singular}s`) =>
  `${count} ${count === 1 ? singular : pluralForm}`;

export default function TaskCard({ task }) {
  const overdue = Boolean(task.isOverdue);
  const commentCount = task.commentCount ?? 0;

  return (
    <Link to={`/tasks/${task.id ?? task._id}`} className="team-card task-card">
      <div className="team-card-top">
        <Badge value={task.status} />
        <Badge value={task.priority} type="priority" />
      </div>

      <div className="team-card-copy">
        <h2>{task.title}</h2>
        <p>{task.description || "No description yet. Add one to clarify the work."}</p>
      </div>

      <div className="team-card-meta">
        <span>
          <FolderKanban size={15} />
          {task.project?.name ?? "Project"}
        </span>
        <span className={overdue ? "text-danger" : undefined}>
          <CalendarDays size={15} />
          {task.dueDate
            ? `${overdue ? "Overdue · " : ""}Due ${formatDate(task.dueDate, { year: "numeric" })} (${getDueLabel(task.dueDate)})`
            : "No due date"}
        </span>
        <span>
          <MessageSquare size={15} />
          {plural(commentCount, "comment")}
        </span>
      </div>

      <div className="team-card-footer">
        <span className="task-card-assignee">
          {task.assignee ? (
            <>
              <Avatar user={task.assignee} size="xs" ariaHidden />
              {task.assignee.name}
            </>
          ) : (
            <>
              <UserRound size={15} />
              Unassigned
            </>
          )}
        </span>
        <span className="team-card-open">
          View task
          <ArrowUpRight size={15} />
        </span>
      </div>
    </Link>
  );
}
