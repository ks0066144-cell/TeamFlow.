import { useEffect, useState } from "react";
import { Activity, AlertTriangle } from "lucide-react";

import Avatar from "../Avatar.jsx";
import EmptyState from "../EmptyState.jsx";
import Spinner from "../Spinner.jsx";
import { getActivities } from "../../api/activities.js";
import { getApiError } from "../../utils/errors.js";
import { formatFullDate, formatRelativeTime } from "../../utils/format.js";

const PAGE_LIMIT = 20;

export default function TaskActivity({ taskId, refreshToken = 0 }) {
  const [activities, setActivities] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const result = await getActivities({ task: taskId, page: 1, limit: PAGE_LIMIT });
        if (!cancelled) {
          setActivities(result.activities);
          setPagination(result.pagination);
          setError("");
        }
      } catch (requestError) {
        if (!cancelled) {
          const apiError = getApiError(requestError, "We couldn’t load this task’s activity.");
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

    load();

    return () => {
      cancelled = true;
    };
  }, [reloadToken, refreshToken, taskId]);

  const handleLoadMore = async () => {
    if (!pagination || loadingMore) {
      return;
    }

    setLoadingMore(true);

    try {
      const result = await getActivities({
        task: taskId,
        page: pagination.page + 1,
        limit: PAGE_LIMIT,
      });
      setActivities((current) => [...current, ...result.activities]);
      setPagination(result.pagination);
    } catch (requestError) {
      setError(getApiError(requestError, "We couldn’t load more activity.").message);
    } finally {
      setLoadingMore(false);
    }
  };

  const hasMore = pagination && pagination.page < pagination.pages;

  return (
    <section className="panel task-activity-panel" aria-labelledby="task-activity-heading">
      <div className="panel-header">
        <div>
          <h2 id="task-activity-heading">
            Activity <span className="panel-total">{pagination?.total ?? activities.length}</span>
          </h2>
          <p>Creation, assignments, status changes, and comments.</p>
        </div>
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          <AlertTriangle size={17} />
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

      {loading ? (
        <p className="teams-refreshing">
          <Spinner size={15} /> Loading activity…
        </p>
      ) : activities.length === 0 && !error ? (
        <EmptyState
          icon={Activity}
          title="No activity yet"
          description="Changes to this task will appear here."
          compact
        />
      ) : (
        <>
          <ul className="activity-list">
            {activities.map((item) => (
              <li className="activity-row" key={item.id ?? item._id}>
                <Avatar user={item.actor} size="sm" />
                <div className="activity-copy">
                  <p>{item.message}</p>
                  <div className="activity-meta">
                    <time dateTime={item.createdAt} title={formatFullDate(item.createdAt)}>
                      {formatRelativeTime(item.createdAt)}
                    </time>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {hasMore && (
            <button
              type="button"
              className="btn btn-secondary comment-load-more"
              onClick={handleLoadMore}
              disabled={loadingMore}
            >
              {loadingMore && <Spinner size={15} />}
              Load more activity
            </button>
          )}
        </>
      )}
    </section>
  );
}
