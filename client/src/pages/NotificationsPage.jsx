import { useEffect, useState } from "react";
import { AlertTriangle, Bell, CheckCheck, WifiOff } from "lucide-react";
import { useNavigate } from "react-router-dom";

import EmptyState from "../components/EmptyState.jsx";
import Pagination from "../components/Pagination.jsx";
import Spinner from "../components/Spinner.jsx";
import NotificationRow from "../components/notifications/NotificationRow.jsx";
import NotificationSkeleton from "../components/notifications/NotificationSkeleton.jsx";
import {
  deleteNotification,
  emitNotificationsChanged,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/notifications.js";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { getApiError } from "../utils/errors.js";
import { getSafeInternalPath } from "../utils/format.js";

const PAGE_LIMIT = 20;

const getId = (item) => item?.id ?? item?._id;
const isUnread = (notification) => !(notification.isRead || notification.readAt);

export default function NotificationsPage() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useDocumentTitle(unreadCount > 0 ? `Notifications (${unreadCount})` : "Notifications");

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const result = await getNotifications({
          unread: filter === "unread" ? true : undefined,
          page,
          limit: PAGE_LIMIT,
        });

        if (!cancelled) {
          setNotifications(result.notifications);
          setPagination(result.pagination);
          setUnreadCount(result.unreadCount);
          setError("");
        }
      } catch (requestError) {
        if (!cancelled) {
          const apiError = getApiError(requestError, "We couldn’t load your notifications.");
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
  }, [filter, page, reloadToken]);

  const applyReadLocally = (notificationId) => {
    setNotifications((current) => {
      if (filter === "unread") {
        return current.filter((item) => getId(item) !== notificationId);
      }
      return current.map((item) =>
        getId(item) === notificationId ? { ...item, readAt: new Date().toISOString(), isRead: true } : item,
      );
    });
    setPagination((current) =>
      current && filter === "unread" ? { ...current, total: Math.max(0, current.total - 1) } : current,
    );
    setUnreadCount((current) => {
      const next = Math.max(0, current - 1);
      emitNotificationsChanged(next);
      return next;
    });
  };

  const handleOpen = (notification) => {
    const notificationId = getId(notification);

    if (isUnread(notification)) {
      applyReadLocally(notificationId);
      // Fire-and-forget: navigation should not wait on the request. A failed
      // update resyncs from the server via the badge/list reload below.
      markNotificationRead(notificationId).catch(() => {
        emitNotificationsChanged();
        setReloadToken((token) => token + 1);
      });
    }

    navigate(getSafeInternalPath(notification.link));
  };

  const handleMarkRead = async (notification) => {
    const notificationId = getId(notification);
    setBusyId(notificationId);

    try {
      await markNotificationRead(notificationId);
      applyReadLocally(notificationId);
      if (filter === "unread" && notifications.length === 1 && page > 1) {
        setPage(page - 1);
      }
    } catch (requestError) {
      setError(getApiError(requestError, "We couldn’t mark this notification as read.").message);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (notification) => {
    const notificationId = getId(notification);
    const wasUnread = isUnread(notification);
    setBusyId(notificationId);

    try {
      await deleteNotification(notificationId);
      setNotifications((current) => current.filter((item) => getId(item) !== notificationId));
      setPagination((current) =>
        current ? { ...current, total: Math.max(0, current.total - 1) } : current,
      );
      if (wasUnread) {
        setUnreadCount((current) => {
          const next = Math.max(0, current - 1);
          emitNotificationsChanged(next);
          return next;
        });
      }
      if (notifications.length === 1 && page > 1) {
        setPage(page - 1);
      }
    } catch (requestError) {
      setError(getApiError(requestError, "We couldn’t delete this notification.").message);
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) {
      return;
    }

    const previousNotifications = notifications;
    const previousUnreadCount = unreadCount;
    setMarkingAll(true);
    setNotifications((current) =>
      filter === "unread"
        ? []
        : current.map((item) => ({ ...item, readAt: new Date().toISOString(), isRead: true })),
    );
    setUnreadCount(0);
    emitNotificationsChanged(0);

    try {
      await markAllNotificationsRead();
      if (filter === "unread") {
        setPagination((current) => (current ? { ...current, total: 0 } : current));
        setPage(1);
      }
    } catch (requestError) {
      setNotifications(previousNotifications);
      setUnreadCount(previousUnreadCount);
      emitNotificationsChanged(previousUnreadCount);
      setError(getApiError(requestError, "We couldn’t mark all notifications as read.").message);
    } finally {
      setMarkingAll(false);
    }
  };

  const handleFilterChange = (nextFilter) => {
    setFilter(nextFilter);
    setPage(1);
  };

  const showInitialSkeleton = loading && !pagination;

  return (
    <div className="notifications-page">
      <header className="page-heading">
        <div>
          <span className="page-eyebrow">Workspace</span>
          <h1>Notifications</h1>
          <p>Task assignments, comments, project updates, and team changes.</p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0 || markingAll}
          >
            {markingAll ? <Spinner size={16} /> : <CheckCheck size={16} />}
            Mark all read
          </button>
        </div>
      </header>

      <div className="notifications-toolbar">
        <div className="notification-filters" role="group" aria-label="Filter notifications">
          <button
            type="button"
            className={`btn btn-small ${filter === "all" ? "btn-primary" : "btn-secondary"}`}
            aria-pressed={filter === "all"}
            onClick={() => handleFilterChange("all")}
          >
            All
          </button>
          <button
            type="button"
            className={`btn btn-small ${filter === "unread" ? "btn-primary" : "btn-secondary"}`}
            aria-pressed={filter === "unread"}
            onClick={() => handleFilterChange("unread")}
          >
            Unread ({unreadCount})
          </button>
        </div>
        <span className="teams-count" aria-live="polite">
          {pagination
            ? `${pagination.total} ${pagination.total === 1 ? "notification" : "notifications"}`
            : ""}
        </span>
      </div>

      {error && (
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
        <section className="panel notifications-panel">
          <NotificationSkeleton />
        </section>
      ) : error && notifications.length === 0 ? (
        <section className="panel dashboard-error">
          <span className="dashboard-error-icon" aria-hidden="true">
            <WifiOff size={25} />
          </span>
          <div>
            <h2>We couldn’t load your notifications</h2>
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
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filter === "unread" ? "You’re all caught up" : "No notifications yet"}
          description={
            filter === "unread"
              ? "Unread notifications from your teams will appear here."
              : "Assignments, comments, and updates from your teams will appear here."
          }
          compact
        />
      ) : (
        <>
          <section className="panel notifications-panel" aria-label="Notifications">
            {notifications.map((notification) => (
              <NotificationRow
                key={getId(notification)}
                notification={notification}
                onOpen={handleOpen}
                onMarkRead={handleMarkRead}
                onDelete={handleDelete}
                busy={busyId === getId(notification)}
              />
            ))}
          </section>
          <Pagination pagination={pagination} onPageChange={setPage} disabled={loading} />
        </>
      )}
    </div>
  );
}
