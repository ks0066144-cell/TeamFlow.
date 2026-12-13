import { useEffect, useState } from "react";
import { AlertTriangle, ListTodo, Plus, Search, WifiOff, X } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import EmptyState from "../components/EmptyState.jsx";
import Pagination from "../components/Pagination.jsx";
import SelectField from "../components/forms/SelectField.jsx";
import Spinner from "../components/Spinner.jsx";
import TaskCard from "../components/tasks/TaskCard.jsx";
import TaskCardSkeleton from "../components/tasks/TaskCardSkeleton.jsx";
import TaskFormModal from "../components/tasks/TaskFormModal.jsx";
import { getProjects } from "../api/projects.js";
import { getTasks } from "../api/tasks.js";
import { useAuth } from "../context/auth-context.js";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { getApiError } from "../utils/errors.js";

const PAGE_LIMIT = 9;
const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "todo", label: "To do" },
  { value: "in_progress", label: "In progress" },
  { value: "in_review", label: "In review" },
  { value: "completed", label: "Completed" },
];
const PRIORITY_OPTIONS = [
  { value: "", label: "All priorities" },
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const getId = (value) => value?.id ?? value?._id ?? value;

export default function TasksPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const currentUserId = user?.id ?? user?._id;
  const [searchParams, setSearchParams] = useSearchParams();
  const projectFilter = searchParams.get("project") ?? "";

  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [assignedToMe, setAssignedToMe] = useState(false);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useDocumentTitle("Tasks");

  const debouncedSearch = useDebouncedValue(search, 300);
  const isSearching = debouncedSearch.trim().length > 0;
  const isFiltered =
    isSearching || Boolean(status) || Boolean(priority) || Boolean(projectFilter) || assignedToMe;

  useEffect(() => {
    let cancelled = false;

    const loadProjects = async () => {
      try {
        const result = await getProjects({ page: 1, limit: 100 });
        if (!cancelled) {
          setProjects(result.projects);
        }
      } catch {
        // Project options are best-effort; the task list below surfaces errors.
      }
    };

    loadProjects();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const result = await getTasks({
          q: debouncedSearch.trim() || undefined,
          status: status || undefined,
          priority: priority || undefined,
          project: projectFilter || undefined,
          assignee: assignedToMe ? currentUserId : undefined,
          page,
          limit: PAGE_LIMIT,
        });

        if (!cancelled) {
          setTasks(result.tasks);
          setPagination(result.pagination);
          setError("");
        }
      } catch (requestError) {
        if (!cancelled) {
          const apiError = getApiError(requestError, "We couldn’t load your tasks.");
          if (apiError.status !== 401) {
            setError(apiError.message);
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    const timer = window.setTimeout(() => {
      if (!cancelled) {
        setLoading(true);
      }
      load();
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [assignedToMe, currentUserId, debouncedSearch, page, priority, projectFilter, reloadToken, status]);

  const setProjectFilter = (projectId) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (projectId) {
          next.set("project", projectId);
        } else {
          next.delete("project");
        }
        return next;
      },
      { replace: true },
    );
  };

  const resetFilters = () => {
    setSearch("");
    setStatus("");
    setPriority("");
    setAssignedToMe(false);
    setProjectFilter("");
    setPage(1);
  };

  const handleCreated = (task) => {
    setCreateOpen(false);
    navigate(`/tasks/${task.id ?? task._id}`);
  };

  const selectedProjectName = projects.find((project) => getId(project) === projectFilter)?.name;
  const showInitialSkeleton = loading && !pagination;
  const hasNoTasksAtAll = !loading && tasks.length === 0 && !isFiltered;

  return (
    <div className="tasks-page">
      <header className="page-heading">
        <div>
          <span className="page-eyebrow">Workspace</span>
          <h1>Tasks</h1>
          <p>
            {projectFilter && selectedProjectName
              ? `Tasks in ${selectedProjectName}.`
              : "Work items across your projects and teams."}
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={17} />
            New task
          </button>
        </div>
      </header>

      <div className="projects-toolbar">
        <div className="field-control teams-search">
          <span className="field-icon" aria-hidden="true">
            <Search size={18} />
          </span>
          <input
            type="search"
            className="field-input has-icon teams-search-input"
            placeholder="Search tasks…"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            maxLength={140}
            aria-label="Search tasks"
          />
          {search && (
            <button
              type="button"
              className="teams-search-clear"
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="projects-filters">
          <SelectField
            id="tasks-status-filter"
            label="Status"
            className="projects-filter"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>

          <SelectField
            id="tasks-priority-filter"
            label="Priority"
            className="projects-filter"
            value={priority}
            onChange={(event) => {
              setPriority(event.target.value);
              setPage(1);
            }}
          >
            {PRIORITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>

          <SelectField
            id="tasks-project-filter"
            label="Project"
            className="projects-filter"
            value={projectFilter}
            onChange={(event) => {
              setProjectFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All projects</option>
            {projects.map((project) => (
              <option key={getId(project)} value={getId(project)}>
                {project.name}
              </option>
            ))}
          </SelectField>

          <button
            type="button"
            className={`btn ${assignedToMe ? "btn-primary" : "btn-secondary"} tasks-mine-toggle`}
            aria-pressed={assignedToMe}
            onClick={() => {
              setAssignedToMe((current) => !current);
              setPage(1);
            }}
          >
            Assigned to me
          </button>
        </div>

        <span className="teams-count" aria-live="polite">
          {loading && !pagination
            ? "Loading…"
            : pagination
              ? `${pagination.total} ${pagination.total === 1 ? "task" : "tasks"}${isFiltered ? " found" : ""}`
              : ""}
        </span>
      </div>

      {error && !showInitialSkeleton && (
        <div className="alert alert--error teams-alert" role="alert">
          <AlertTriangle size={18} />
          <span>{error}</span>
          <button
            type="button"
            className="alert-action"
            onClick={() => setReloadToken((token) => token + 1)}
          >
            Retry
          </button>
        </div>
      )}

      {showInitialSkeleton ? (
        <div className="teams-grid" aria-busy="true" aria-live="polite">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <TaskCardSkeleton key={item} />
          ))}
        </div>
      ) : error && tasks.length === 0 && !isFiltered ? (
        <section className="panel dashboard-error">
          <span className="dashboard-error-icon" aria-hidden="true">
            <WifiOff size={25} />
          </span>
          <div>
            <h2>We couldn’t load your tasks</h2>
            <p>{error}</p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setReloadToken((token) => token + 1)}
          >
            Try again
          </button>
        </section>
      ) : hasNoTasksAtAll ? (
        <EmptyState
          icon={ListTodo}
          title="No tasks yet"
          description="Create your first task inside a project to start tracking work."
          action={
            <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
              <Plus size={17} />
              Create a task
            </button>
          }
        />
      ) : tasks.length === 0 && isFiltered ? (
        <EmptyState
          icon={Search}
          title="No tasks match your filters"
          description="Try a different search term, status, priority, or project."
          action={
            <button type="button" className="btn btn-secondary" onClick={resetFilters}>
              Clear filters
            </button>
          }
        />
      ) : (
        <>
          <div className={`teams-grid ${loading ? "is-refreshing" : ""}`} aria-busy={loading || undefined}>
            {tasks.map((task) => (
              <TaskCard key={task.id ?? task._id} task={task} />
            ))}
          </div>
          {loading && (
            <p className="teams-refreshing">
              <Spinner size={15} /> Updating tasks…
            </p>
          )}
          <Pagination pagination={pagination} onPageChange={setPage} disabled={loading} />
        </>
      )}

      {projects.length === 0 && !showInitialSkeleton && !error && (
        <p className="tasks-projects-note">
          No projects are available yet —{" "}
          <Link to="/projects" className="project-team-link">
            create a project first
          </Link>{" "}
          and then add tasks to it.
        </p>
      )}

      {createOpen && (
        <TaskFormModal
          mode="create"
          projects={projects}
          defaultProjectId={projectFilter}
          onClose={() => setCreateOpen(false)}
          onSaved={handleCreated}
        />
      )}
    </div>
  );
}
