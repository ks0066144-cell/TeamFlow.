import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Plus,
  Search,
  UsersRound,
  WifiOff,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import EmptyState from "../components/EmptyState.jsx";
import Pagination from "../components/Pagination.jsx";
import Spinner from "../components/Spinner.jsx";
import TeamCard from "../components/teams/TeamCard.jsx";
import TeamCardSkeleton from "../components/teams/TeamCardSkeleton.jsx";
import TeamFormModal from "../components/teams/TeamFormModal.jsx";
import { getTeams } from "../api/teams.js";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { getApiError } from "../utils/errors.js";

const PAGE_LIMIT = 9;

export default function TeamsPage() {
  const navigate = useNavigate();
  const [teams, setTeams] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useDocumentTitle("Teams");

  const debouncedSearch = useDebouncedValue(search, 300);
  const isSearching = debouncedSearch.trim().length > 0;

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const result = await getTeams({
          q: debouncedSearch.trim() || undefined,
          page,
          limit: PAGE_LIMIT,
        });

        if (!cancelled) {
          setTeams(result.teams);
          setPagination(result.pagination);
          setError("");
        }
      } catch (requestError) {
        if (!cancelled) {
          const apiError = getApiError(
            requestError,
            "We couldn’t load your teams.",
          );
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
  }, [debouncedSearch, page, reloadToken]);

  const handleSearchChange = (event) => {
    setSearch(event.target.value);
    setPage(1);
  };

  const handleClearSearch = () => {
    setSearch("");
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    setPage(nextPage);
  };

  const handleCreated = (team) => {
    setCreateOpen(false);
    navigate(`/teams/${team.id ?? team._id}`);
  };

  const showInitialSkeleton = loading && !pagination;
  const hasNoTeamsAtAll = !loading && teams.length === 0 && !isSearching;

  return (
    <div className="teams-page">
      <header className="page-heading">
        <div>
          <span className="page-eyebrow">Workspace</span>
          <h1>Teams</h1>
          <p>The groups you belong to and work with.</p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCreateOpen(true)}
          >
            <Plus size={17} />
            New team
          </button>
        </div>
      </header>

      <div className="teams-toolbar">
        <div className="field-control teams-search">
          <span className="field-icon" aria-hidden="true">
            <Search size={18} />
          </span>
          <input
            type="search"
            className="field-input has-icon teams-search-input"
            placeholder="Search teams…"
            value={search}
            onChange={handleSearchChange}
            maxLength={80}
            aria-label="Search teams"
          />
          {search && (
            <button
              type="button"
              className="teams-search-clear"
              onClick={handleClearSearch}
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </div>
        <span className="teams-count" aria-live="polite">
          {loading && !pagination ? (
            "Loading…"
          ) : pagination ? (
            <>
              {pagination.total}{" "}
              {pagination.total === 1 ? "team" : "teams"}
              {isSearching ? " found" : ""}
            </>
          ) : (
            ""
          )}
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
            <TeamCardSkeleton key={item} />
          ))}
        </div>
      ) : error && teams.length === 0 && !isSearching ? (
        <section className="panel dashboard-error">
          <span className="dashboard-error-icon" aria-hidden="true">
            <WifiOff size={25} />
          </span>
          <div>
            <h2>We couldn’t load your teams</h2>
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
      ) : hasNoTeamsAtAll ? (
        <EmptyState
          icon={UsersRound}
          title="No teams yet"
          description="Create your first team to start inviting people and organising work together."
          action={
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setCreateOpen(true)}
            >
              <Plus size={17} />
              Create a team
            </button>
          }
        />
      ) : teams.length === 0 && isSearching ? (
        <EmptyState
          icon={Search}
          title="No teams match your search"
          description={`Nothing found for “${debouncedSearch.trim()}”. Try a different name or description.`}
          action={
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleClearSearch}
            >
              Clear search
            </button>
          }
        />
      ) : (
        <>
          <div
            className={`teams-grid ${loading ? "is-refreshing" : ""}`}
            aria-busy={loading || undefined}
          >
            {teams.map((team) => (
              <TeamCard key={team.id ?? team._id} team={team} />
            ))}
          </div>
          {loading && (
            <p className="teams-refreshing">
              <Spinner size={15} /> Updating teams…
            </p>
          )}
          <Pagination
            pagination={pagination}
            onPageChange={handlePageChange}
            disabled={loading}
          />
        </>
      )}

      {createOpen && (
        <TeamFormModal
          mode="create"
          onClose={() => setCreateOpen(false)}
          onSaved={handleCreated}
        />
      )}
    </div>
  );
}
