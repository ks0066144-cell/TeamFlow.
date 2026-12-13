import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  FolderKanban,
  MessageSquare,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserRound,
  UsersRound,
  WifiOff,
  X,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import Avatar from "../components/Avatar.jsx";
import Badge from "../components/Badge.jsx";
import RoleBadge from "../components/RoleBadge.jsx";
import DeleteTaskDialog from "../components/tasks/DeleteTaskDialog.jsx";
import TaskActivity from "../components/tasks/TaskActivity.jsx";
import TaskComments from "../components/tasks/TaskComments.jsx";
import TaskDetailSkeleton from "../components/tasks/TaskDetailSkeleton.jsx";
import TaskFormModal from "../components/tasks/TaskFormModal.jsx";
import { getTask } from "../api/tasks.js";
import { getProjects } from "../api/projects.js";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { getApiError } from "../utils/errors.js";
import { formatDate, getDueLabel } from "../utils/format.js";

export default function TaskDetailPage() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const [task, setTask] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [commentCountOverride, setCommentCountOverride] = useState(null);
  const [activityRefreshToken, setActivityRefreshToken] = useState(0);

  const refreshActivity = useCallback(() => {
    setActivityRefreshToken((token) => token + 1);
  }, []);

  useDocumentTitle(task ? task.title : "Task details");

  const fetchTask = useCallback(async () => {
    const data = await getTask(taskId);
    setTask(data);
    setLoadError("");
    return data;
  }, [taskId]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await getTask(taskId);
        if (!cancelled) {
          setTask(data);
          setLoadError("");
        }
      } catch (requestError) {
        if (!cancelled) {
          const apiError = getApiError(requestError, "We couldn’t load this task.");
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
  }, [taskId]);

  useEffect(() => {
    let cancelled = false;

    const loadProjects = async () => {
      try {
        const result = await getProjects({ page: 1, limit: 100 });
        if (!cancelled) {
          setProjects(result.projects);
        }
      } catch {
        // Only used to resolve the task's project in the edit form.
      }
    };

    loadProjects();

    return () => {
      cancelled = true;
    };
  }, []);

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
      await fetchTask();
    } catch (requestError) {
      const apiError = getApiError(requestError, "We couldn’t load this task.");
      if (apiError.status !== 401) {
        setLoadError(apiError.message);
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading && !task) {
    return <TaskDetailSkeleton />;
  }

  if (loadError && !task) {
    return (
      <div className="task-detail-page">
        <nav className="team-breadcrumbs" aria-label="Breadcrumb">
          <Link to="/tasks" className="team-back-link">
            <ArrowLeft size={15} />
            All tasks
          </Link>
        </nav>
        <section className="panel dashboard-error">
          <span className="dashboard-error-icon" aria-hidden="true">
            <WifiOff size={25} />
          </span>
          <div>
            <h2>Task not available</h2>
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

  if (!task) {
    return null;
  }

  const role = task.currentUserRole;
  const canModify = Boolean(task.canModify);
  const canDelete = Boolean(task.canDelete);
  const projectId = task.project?.id ?? task.project?._id ?? task.project;
  const teamId = task.team?.id ?? task.team?._id ?? task.team;
  const overdue = Boolean(task.isOverdue);
  const commentCount = commentCountOverride ?? task.commentCount ?? 0;

  return (
    <div className="task-detail-page">
      <nav className="team-breadcrumbs" aria-label="Breadcrumb">
        <Link to="/tasks" className="team-back-link">
          <ArrowLeft size={15} />
          All tasks
        </Link>
      </nav>

      <header className="team-hero">
        <div className="team-hero-main">
          <span className="project-icon task-hero-icon" aria-hidden="true">
            <FolderKanban size={26} />
          </span>
          <div className="team-hero-copy">
            <div className="team-title-line">
              <h1>{task.title}</h1>
              <Badge value={task.status} />
              <Badge value={task.priority} type="priority" />
            </div>
            <p>{task.description || "No description yet. Add one so everyone knows what “done” looks like."}</p>
            <div className="team-hero-meta">
              <span>
                <FolderKanban size={15} />
                <Link to={`/projects/${projectId}`} className="project-team-link">
                  {task.project?.name ?? "Project"}
                </Link>
              </span>
              <span>
                <UsersRound size={15} />
                <Link to={`/teams/${teamId}`} className="project-team-link">
                  {task.team?.name ?? "Team"}
                </Link>
              </span>
              <span className={overdue ? "project-due-overdue" : undefined}>
                <CalendarDays size={15} />
                {task.dueDate
                  ? `${overdue ? "Overdue · " : ""}${getDueLabel(task.dueDate)}`
                  : "No due date"}
              </span>
              <span>
                <MessageSquare size={15} />
                {commentCount} {commentCount === 1 ? "comment" : "comments"}
              </span>
            </div>
          </div>
        </div>

        {(canModify || canDelete) && (
          <div className="team-hero-actions project-hero-actions">
            {canModify && (
              <button type="button" className="btn btn-secondary" onClick={() => setEditOpen(true)}>
                <Pencil size={16} />
                Edit task
              </button>
            )}
            {canDelete && (
              <button type="button" className="btn btn-danger-ghost" onClick={() => setDeleteOpen(true)}>
                <Trash2 size={16} />
                Delete
              </button>
            )}
          </div>
        )}
      </header>

      {feedback && (
        <div
          className={`alert alert--${feedback.type} team-feedback`}
          role={feedback.type === "error" ? "alert" : "status"}
        >
          {feedback.type === "error" ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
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
        <section className="panel task-overview-panel" aria-labelledby="task-overview-heading">
          <div className="panel-header">
            <div>
              <h2 id="task-overview-heading">Overview</h2>
              <p>What this task involves, at a glance.</p>
            </div>
          </div>

          <p className="task-description">
            {task.description || "No description has been added to this task yet."}
          </p>

          {task.status === "completed" && task.completedAt && (
            <p className="project-completed-note">
              Completed on{" "}
              {formatDate(task.completedAt, { month: "long", day: "numeric", year: "numeric" })}
            </p>
          )}
        </section>

        <aside className="team-detail-sidebar">
          <section className="panel" aria-labelledby="task-details-heading">
            <div className="panel-header">
              <div>
                <h2 id="task-details-heading">Task details</h2>
                <p>Assignment, dates, and your access.</p>
              </div>
            </div>

            <div className="team-owner-card">
              {task.assignee ? (
                <>
                  <Avatar user={task.assignee} size="md" />
                  <div className="team-owner-copy">
                    <p className="team-owner-name">{task.assignee.name}</p>
                    <p className="team-owner-email">{task.assignee.email}</p>
                  </div>
                  <span className="project-created-label">Assignee</span>
                </>
              ) : (
                <>
                  <span className="project-icon" aria-hidden="true">
                    <UserRound size={17} />
                  </span>
                  <div className="team-owner-copy">
                    <p className="team-owner-name">Unassigned</p>
                    <p className="team-owner-email">No one is responsible yet</p>
                  </div>
                </>
              )}
            </div>

            <dl className="team-meta-list">
              <div className="team-meta-row">
                <dt>Project</dt>
                <dd>
                  <Link to={`/projects/${projectId}`} className="project-team-link">
                    {task.project?.name ?? "—"}
                  </Link>
                </dd>
              </div>
              <div className="team-meta-row">
                <dt>Team</dt>
                <dd>
                  <Link to={`/teams/${teamId}`} className="project-team-link">
                    {task.team?.name ?? "—"}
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
                  <Badge value={task.status} />
                </dd>
              </div>
              <div className="team-meta-row">
                <dt>Priority</dt>
                <dd>
                  <Badge value={task.priority} type="priority" />
                </dd>
              </div>
              <div className="team-meta-row">
                <dt>Due date</dt>
                <dd className={overdue ? "project-due-overdue" : undefined}>
                  {task.dueDate
                    ? `${formatDate(task.dueDate, { year: "numeric" })} (${getDueLabel(task.dueDate)})`
                    : "No due date"}
                </dd>
              </div>
              <div className="team-meta-row">
                <dt>Created by</dt>
                <dd>{task.createdBy?.name ?? "—"}</dd>
              </div>
              <div className="team-meta-row">
                <dt>Created</dt>
                <dd>
                  {formatDate(task.createdAt, { month: "long", day: "numeric", year: "numeric" })}
                </dd>
              </div>
              <div className="team-meta-row">
                <dt>Comments</dt>
                <dd>
                  {commentCount} {commentCount === 1 ? "comment" : "comments"}
                </dd>
              </div>
            </dl>
          </section>

          {!canModify && (
            <section className="panel ownership-panel" aria-labelledby="task-access-heading">
              <div className="ownership-head">
                <span className="ownership-icon" aria-hidden="true">
                  <ShieldCheck size={19} />
                </span>
                <div>
                  <h2 id="task-access-heading">Your access</h2>
                  <p>
                    You can view this task. As a team member you can only edit tasks you created or
                    that are assigned to you; managers and the owner can edit any task.
                  </p>
                </div>
              </div>
            </section>
          )}
        </aside>
      </div>

      <TaskComments
        taskId={task.id ?? task._id}
        onCountChange={setCommentCountOverride}
        onActivityChange={refreshActivity}
      />

      <TaskActivity
        taskId={task.id ?? task._id}
        refreshToken={activityRefreshToken}
      />

      {editOpen && (
        <TaskFormModal
          mode="edit"
          task={task}
          projects={projects}
          onClose={() => setEditOpen(false)}
          onSaved={(updatedTask) => {
            setTask((current) => ({ ...current, ...updatedTask }));
            setEditOpen(false);
            setFeedback({ type: "success", message: "Task details updated." });
            refreshActivity();
          }}
        />
      )}

      {deleteOpen && (
        <DeleteTaskDialog
          task={task}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => {
            setDeleteOpen(false);
            navigate(projectId ? `/tasks?project=${projectId}` : "/tasks", { replace: true });
          }}
        />
      )}
    </div>
  );
}
