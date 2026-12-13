import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, FolderKanban, Plus, Search, WifiOff, X } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";

import EmptyState from "../components/EmptyState.jsx";
import Pagination from "../components/Pagination.jsx";
import SelectField from "../components/forms/SelectField.jsx";
import Spinner from "../components/Spinner.jsx";
import ProjectCard from "../components/projects/ProjectCard.jsx";
import ProjectCardSkeleton from "../components/projects/ProjectCardSkeleton.jsx";
import ProjectFormModal from "../components/projects/ProjectFormModal.jsx";
import { getProjects } from "../api/projects.js";
import { getTeams } from "../api/teams.js";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { getApiError } from "../utils/errors.js";

const PAGE_LIMIT = 9;
const MANAGER_ROLES = ["owner", "manager"];
const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "planning", label: "Planning" },
  { value: "active", label: "Active" },
  { value: "on_hold", label: "On hold" },
  { value: "completed", label: "Completed" },
];

const getTeamId = (team) => team?.id ?? team?._id ?? team;

export default function ProjectsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projects, setProjects] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [teams, setTeams] = useState([]);
  const [teamsLoaded, setTeamsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const teamFilter = searchParams.get("team") ?? "";
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useDocumentTitle("Projects");

  const debouncedSearch = useDebouncedValue(search, 300);
  const isSearching = debouncedSearch.trim().length > 0;
  const isFiltered = isSearching || Boolean(status) || Boolean(teamFilter);

  const manageableTeams = useMemo(
    () => teams.filter((team) => MANAGER_ROLES.includes(team.currentUserRole)),
    [teams],
  );
  const canCreateProject = !teamsLoaded || manageableTeams.length > 0;

  useEffect(() => {
    let cancelled = false;

    const loadTeams = async () => {
      try {
        const result = await getTeams({ page: 1, limit: 100 });
        if (!cancelled) {
          setTeams(result.teams);
        }
      } catch {
        // Team filter/create options are best-effort; the project list below
        // surfaces the primary error state.
      } finally {
        if (!cancelled) {
          setTeamsLoaded(true);
        }
      }
    };

    loadTeams();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const result = await getProjects({
          q: debouncedSearch.trim() || undefined,
          status: status || undefined,
          team: teamFilter || undefined,
          page,
          limit: PAGE_LIMIT,
        });

        if (!cancelled) {
          setProjects(result.projects);
          setPagination(result.pagination);
          setError("");
        }
      } catch (requestError) {
        if (!cancelled) {
          const apiError = getApiError(requestError, "We couldn’t load your projects.");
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
  }, [debouncedSearch, page, reloadToken, status, teamFilter]);

  const setTeamFilter = (teamId) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (teamId) {
          next.set("team", teamId);
        } else {
          next.delete("team");
        }
        return next;
      },
      { replace: true },
    );
  };

  const resetFilters = () => {
    setSearch("");
    setStatus("");
    setTeamFilter("");
    setPage(1);
  };

  const handleCreated = (project) => {
    setCreateOpen(false);
    navigate(`/projects/${project.id ?? project._id}`);
  };

  const showInitialSkeleton = loading && !pagination;
  const hasNoProjectsAtAll = !loading && projects.length === 0 && !isFiltered;

  return (
    <div className="projects-page">
      <header className="page-heading">
        <div>
          <span className="page-eyebrow">Workspace</span>
          <h1>Projects</h1>
          <p>The projects you can access across your teams.</p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCreateOpen(true)}
            disabled={!canCreateProject}
            title={canCreateProject ? undefined : "You need an owner or manager role to create a project"}
          >
            <Plus size={17} />
            New project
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
            placeholder="Search projects…"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            maxLength={100}
            aria-label="Search projects"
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
            id="projects-status-filter"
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
            id="projects-team-filter"
            label="Team"
            className="projects-filter"
            value={teamFilter}
            onChange={(event) => {
              setTeamFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All teams</option>
            {teams.map((team) => (
              <option key={getTeamId(team)} value={getTeamId(team)}>
                {team.name}
              </option>
            ))}
          </SelectField>
        </div>

        <span className="teams-count" aria-live="polite">
          {loading && !pagination
            ? "Loading…"
            : pagination
              ? `${pagination.total} ${pagination.total === 1 ? "project" : "projects"}${isFiltered ? " found" : ""}`
              : ""}
        </span>
      </div>

      {teamsLoaded && manageableTeams.length === 0 && (
        <p className="projects-role-note">
          You can view projects in your teams. Creating or editing a project needs an owner or
          manager role in that team.
        </p>
      )}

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
            <ProjectCardSkeleton key={item} />
          ))}
        </div>
      ) : error && projects.length === 0 && !isFiltered ? (
        <section className="panel dashboard-error">
          <span className="dashboard-error-icon" aria-hidden="true">
            <WifiOff size={25} />
          </span>
          <div>
            <h2>We couldn’t load your projects</h2>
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
      ) : hasNoProjectsAtAll ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description={
            canCreateProject
              ? "Create your first project to set a goal and deadline for your team."
              : "Projects shared with you will appear here. Ask a team owner or manager to create one."
          }
          action={
            canCreateProject && (
              <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
                <Plus size={17} />
                Create a project
              </button>
            )
          }
        />
      ) : projects.length === 0 && isFiltered ? (
        <EmptyState
          icon={Search}
          title="No projects match your filters"
          description="Try a different search term, status, or team."
          action={
            <button type="button" className="btn btn-secondary" onClick={resetFilters}>
              Clear filters
            </button>
          }
        />
      ) : (
        <>
          <div className={`teams-grid ${loading ? "is-refreshing" : ""}`} aria-busy={loading || undefined}>
            {projects.map((project) => (
              <ProjectCard key={project.id ?? project._id} project={project} />
            ))}
          </div>
          {loading && (
            <p className="teams-refreshing">
              <Spinner size={15} /> Updating projects…
            </p>
          )}
          <Pagination pagination={pagination} onPageChange={setPage} disabled={loading} />
        </>
      )}

      {createOpen && (
        <ProjectFormModal
          mode="create"
          teams={manageableTeams}
          defaultTeamId={teamFilter}
          onClose={() => setCreateOpen(false)}
          onSaved={handleCreated}
        />
      )}
    </div>
  );
}
