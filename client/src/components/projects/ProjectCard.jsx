import { ArrowUpRight, CalendarDays, ListTodo, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";

import Badge from "../Badge.jsx";
import TeamMark from "../TeamMark.jsx";
import { formatDate, getDueLabel, getDueTone, getProgressPercent } from "../../utils/format.js";

const plural = (count, singular, pluralForm = `${singular}s`) =>
  `${count} ${count === 1 ? singular : pluralForm}`;

export default function ProjectCard({ project }) {
  const progress = getProgressPercent(project);
  const taskCount = project.taskCount ?? 0;
  const completedTaskCount = project.completedTaskCount ?? 0;
  const overdue = Boolean(project.isOverdue);
  const dueTone = overdue ? "danger" : getDueTone(project.deadline);

  return (
    <Link to={`/projects/${project.id ?? project._id}`} className="team-card project-card">
      <div className="team-card-top">
        <TeamMark name={project.name} />
        <Badge value={project.status} />
      </div>

      <div className="team-card-copy">
        <h2>{project.name}</h2>
        <p>{project.description || "No description yet. Add one to clarify the goal."}</p>
      </div>

      <div className="project-card-progress">
        <div
          className="progress-track"
          role="progressbar"
          aria-label={`${project.name} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <span className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <span>
          {completedTaskCount} of {taskCount} tasks · {progress}%
        </span>
      </div>

      <div className="team-card-meta">
        <span>
          <UsersRound size={15} />
          {project.team?.name ?? "Team"}
        </span>
        <span>
          <ListTodo size={15} />
          {plural(taskCount, "task")}
        </span>
        <span className={dueTone === "danger" ? "text-danger" : dueTone === "warning" ? "project-due-warning" : ""}>
          <CalendarDays size={15} />
          {overdue ? "Overdue · " : ""}
          Due {formatDate(project.deadline, { year: "numeric" })}
          {project.deadline ? ` (${getDueLabel(project.deadline)})` : ""}
        </span>
      </div>

      <div className="team-card-footer">
        <span className="project-card-creator">Created by {project.createdBy?.name ?? "unknown"}</span>
        <span className="team-card-open">
          View project
          <ArrowUpRight size={15} />
        </span>
      </div>
    </Link>
  );
}
