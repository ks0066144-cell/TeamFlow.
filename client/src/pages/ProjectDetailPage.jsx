import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Flag,
  ListTodo,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UsersRound,
  WifiOff,
  X,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import Avatar from "../components/Avatar.jsx";
import Badge from "../components/Badge.jsx";
import RoleBadge from "../components/RoleBadge.jsx";
import TeamMark from "../components/TeamMark.jsx";
import DeleteProjectDialog from "../components/projects/DeleteProjectDialog.jsx";
import ProjectDetailSkeleton from "../components/projects/ProjectDetailSkeleton.jsx";
import ProjectFormModal from "../components/projects/ProjectFormModal.jsx";
import { getProject } from "../api/projects.js";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { getApiError } from "../utils/errors.js";
import {
  formatDate,
  getDueLabel,
  getProgressPercent,
} from "../utils/format.js";

const MANAGER_ROLES = ["owner", "manager"];

const plural = (count, singular, pluralForm = `${singular}s`) =>
  `${count} ${count === 1 ? singular : pluralForm}`;

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  useDocumentTitle(project ? project.name : "Project details");

  const fetchProject = useCallback(async () => {
    const data = await getProject(projectId);
    setProject(data);
    setLoadError("");
    return data;
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await getProject(projectId);
        if (!cancelled) {
          setProject(data);
          setLoadError("");
        }
      } catch (requestError) {
        if (!cancelled) {
          const apiError = getApiError(requestError, "We couldn’t load this project.");
          if (apiError.status !== 401) {
            setLoadError(apiError.message);
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [projectId]);

  useEffect(() => {
    if (!feedback) {
      return undefined;
    }

    const timer = window.setTimeout(() => setFeedback(null), 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const handleRetry = async () => {
    setLoading(true);
    setLoadError("");

    try {
      await fetchProject();
    } catch (requestError) {
      const apiError = getApiError(requestError, "We couldn’t load this project.");
      if (apiError.status !== 401) {
        setLoadError(apiError.message);
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading && !project) {
    return <ProjectDetailSkeleton />;
  }

  if (loadError && !project) {
    return (
      <div className="project-detail-page">
        <nav className="team-breadcrumbs" aria-label="Breadcrumb">
          <Link to="/projects" className="team-back-link">
            <ArrowLeft size={15} />
            All projects
          </Link>
        </nav>
        <section className="panel dashboard-error">
          <span className="dashboard-error-icon" aria-hidden="true">
            <WifiOff size={25} />
          </span>
          <div>
            <h2>Project not available</h2>
            <p>{loadError}</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={handleRetry}>
            <RefreshCw size={17} />
            Try again
          </button>
        </section>
      </div>
    );
  }

  if (!project) {
    return null;
  }

  const role = project.currentUserRole;
  const canManageProject = MANAGER_ROLES.includes(role);
  const progress = getProgressPercent(project);
  const taskCount = project.taskCount ?? 0;
  const completedTaskCount = project.completedTaskCount ?? 0;
  const teamId = project.team?.id ?? project.team?._id ?? project.team;
  const overdue = Boolean(project.isOverdue);

  return (
    <div className="project-detail-page">
      <nav className="team-breadcrumbs" aria-label="Breadcrumb">
        <Link to="/projects" className="team-back-link">
          <ArrowLeft size={15} />
          All projects
        </Link>
      </nav>

      <header className="team-hero">
        <div className="team-hero-main">
          <TeamMark name={project.name} size="xl" />
          <div className="team-hero-copy">
            <div className="team-title-line">
              <h1>{project.name}</h1>
              <Badge value={project.status} />
            </div>
            <p>
              {project.description ||
                "No description yet. Add one so everyone knows what this project is for."}
            </p>
            <div className="team-hero-meta">
              <span>
                <UsersRound size={15} />
                <Link to={`/teams/${teamId}`} className="project-team-link">
                  {project.team?.name ?? "Team"}
                </Link>
              </span>
              <span>
                <ListTodo size={15} />
                <Link
                  to={`/tasks?project=${project.id ?? project._id}`}
                  className="project-team-link"
                >
                  {plural(taskCount, "task")}
                </Link>
              </span>
              <span className={overdue ? "project-due-overdue" : ""}>
                <CalendarDays size={15} />
                {overdue ? "Overdue · " : ""}
                Due {formatDate(project.deadline, { year: "numeric" })}
                {project.deadline ? ` (${getDueLabel(project.deadline)})` : ""}
              </span>
            </div>
          </div>
        </div>

        {canManageProject && (
          <div className="team-hero-actions project-hero-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setEditOpen(true)}>
              <Pencil size={16} />
              Edit project
            </button>
            <button
              type="button"
              className="btn btn-danger-ghost"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 size={16} />
              Delete
            </button>
          </div>
        )}
      </header>

      {feedback && (
        <div
          className={`alert alert--${feedback.type} team-feedback`}
          role={feedback.type === "error" ? "alert" : "status"}
        >
          {feedback.type === "error" ? (
            <AlertTriangle size={18} />
          ) : (
            <CheckCircle2 size={18} />
          )}
          <span>{feedback.message}</span>
          <button
            type="button"
            className="alert-close"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="project-detail-grid">
        <section className="panel project-progress-panel" aria-labelledby="project-progress-heading">
          <div className="panel-header">
            <div>
              <h2 id="project-progress-heading">
                Progress <span className="panel-total">{progress}%</span>
              </h2>
              <p>Completed tasks against this project’s total.</p>
            </div>
            <Flag size={18} className="project-progress-icon" aria-hidden="true" />
          </div>

          <div
            className="progress-track progress-track--lg"
            role="progressbar"
            aria-label={`${project.name} progress`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <span className="progress-fill" style={{ width: `${progress}%` }} />
          </div>

          <p className="project-progress-copy">
            {completedTaskCount} of {taskCount} {plural(taskCount, "task")} completed
            {taskCount === 0 ? " — tasks will appear here once they are added to this project." : "."}
          </p>

          <p className="project-progress-copy">
            <Link to={`/tasks?project=${project.id ?? project._id}`} className="project-team-link">
              View tasks in this project
            </Link>
          </p>

          {project.completedAt && (
            <p className="project-completed-note">
              Completed on{" "}
              {formatDate(project.completedAt, { month: "long", day: "numeric", year: "numeric" })}
            </p>
          )}
        </section>

        <aside className="team-detail-sidebar">
          <section className="panel" aria-labelledby="project-details-heading">
            <div className="panel-header">
              <div>
                <h2 id="project-details-heading">Project details</h2>
                <p>Team, dates, and your access.</p>
              </div>
            </div>

            {project.createdBy && (
              <div className="team-owner-card">
                <Avatar user={project.createdBy} size="md" />
                <div className="team-owner-copy">
                  <p className="team-owner-name">{project.createdBy.name}</p>
                  <p className="team-owner-email">{project.createdBy.email}</p>
                </div>
                <span className="project-created-label">Created by</span>
              </div>
            )}

            <dl className="team-meta-list">
              <div className="team-meta-row">
                <dt>Team</dt>
                <dd>
                  <Link to={`/teams/${teamId}`} className="project-team-link">
                    {project.team?.name ?? "—"}
                  </Link>
                </dd>
              </div>
              <div className="team-meta-row">
                <dt>Your access</dt>
                <dd>
                  <RoleBadge role={role} />
                </dd>
              </div>
              <div className="team-meta-row">
                <dt>Status</dt>
                <dd>
                  <Badge value={project.status} />
                </dd>
              </div>
              <div className="team-meta-row">
                <dt>Start date</dt>
                <dd>{formatDate(project.startDate, { year: "numeric" })}</dd>
              </div>
              <div className="team-meta-row">
                <dt>Deadline</dt>
                <dd className={overdue ? "project-due-overdue" : ""}>
                  {formatDate(project.deadline, { year: "numeric" })}
                </dd>
              </div>
              <div className="team-meta-row">
                <dt>Created</dt>
                <dd>
                  {formatDate(project.createdAt, {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </dd>
              </div>
            </dl>
          </section>

          {!canManageProject && (
            <section className="panel ownership-panel" aria-labelledby="project-access-heading">
              <div className="ownership-head">
                <span className="ownership-icon" aria-hidden="true">
                  <ShieldCheck size={19} />
                </span>
                <div>
                  <h2 id="project-access-heading">Your access</h2>
                  <p>
                    As a team member you can view this project. Team managers and the owner handle
                    project changes.
                  </p>
                </div>
              </div>
            </section>
          )}
        </aside>
      </div>

      {editOpen && (
        <ProjectFormModal
          mode="edit"
          project={project}
          onClose={() => setEditOpen(false)}
          onSaved={(updatedProject) => {
            setProject((current) => ({ ...current, ...updatedProject }));
            setEditOpen(false);
            setFeedback({ type: "success", message: "Project details updated." });
          }}
        />
      )}

      {deleteOpen && (
        <DeleteProjectDialog
          project={project}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => {
            setDeleteOpen(false);
            navigate(teamId ? `/projects?team=${teamId}` : "/projects", { replace: true });
          }}
        />
      )}
    </div>
  );
}
