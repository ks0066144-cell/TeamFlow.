import { CalendarDays, FolderKanban } from "lucide-react";
import { Link } from "react-router-dom";

import Badge from "../Badge.jsx";
import EmptyState from "../EmptyState.jsx";
import { formatDate } from "../../utils/format.js";

export default function ProjectProgress({ projects = [], referenceTime }) {
  const referenceTimestamp = referenceTime
    ? new Date(referenceTime).getTime()
    : null;

  return (
    <section className="panel projects-panel">
      <div className="panel-header">
        <div>
          <h2>Project progress</h2>
          <p>Recently updated projects</p>
        </div>
        {projects.length > 0 && (
          <span className="panel-total">{projects.length} shown</span>
        )}
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Projects and their progress will appear here."
          compact
        />
      ) : (
        <ul className="project-list">
          {projects.map((project) => {
            const overdue =
              referenceTimestamp !== null &&
              project.deadline &&
              project.status !== "completed" &&
              new Date(project.deadline).getTime() < referenceTimestamp;

            return (
              <li className="project-row" key={project.id ?? project._id}>
                <div className="project-row-head">
                  <div className="project-identity">
                    <span className="project-icon" aria-hidden="true">
                      <FolderKanban size={17} />
                    </span>
                    <div>
                      <Link
                        to={`/projects/${project.id ?? project._id}`}
                        className="project-name project-row-link"
                      >
                        {project.name}
                      </Link>
                      <p className="project-team">{project.team?.name}</p>
                    </div>
                  </div>
                  <Badge value={project.status} />
                </div>

                <div
                  className="progress-track"
                  role="progressbar"
                  aria-label={`${project.name} progress`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={project.progress}
                >
                  <span
                    className="progress-fill"
                    style={{ width: `${project.progress}%` }}
                  />
                </div>

                <div className="project-row-foot">
                  <span>
                    {project.completedTaskCount} of {project.taskCount} tasks ·{" "}
                    {project.progress}%
                  </span>
                  <span className={overdue ? "text-danger" : ""}>
                    <CalendarDays size={14} />
                    {overdue ? "Was due" : "Due"} {formatDate(project.deadline)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
