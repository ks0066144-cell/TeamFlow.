import {
  Bell,
  Check,
  Crown,
  FolderKanban,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserMinus,
  UserPlus,
} from "lucide-react";

import Avatar from "../Avatar.jsx";
import Spinner from "../Spinner.jsx";
import { formatFullDate, formatRelativeTime } from "../../utils/format.js";

const typeIcons = {
  task_assigned: UserPlus,
  task_status_changed: RefreshCw,
  task_commented: MessageSquare,
  project_updated: FolderKanban,
  team_member_added: UserPlus,
  team_member_removed: UserMinus,
  team_role_changed: ShieldCheck,
  team_ownership_transferred: Crown,
};

export default function NotificationRow({
  notification,
  onOpen,
  onMarkRead,
  onDelete,
  busy = false,
}) {
  const isRead = Boolean(notification.isRead || notification.readAt);
  const Icon = typeIcons[notification.type] ?? Bell;

  const contextParts = [
    notification.task?.title,
    notification.project?.name,
    notification.team?.name,
  ].filter(Boolean);

  return (
    <article
      className={`notification-row ${isRead ? "" : "is-unread"}`}
      onClick={() => onOpen(notification)}
    >
      <span className="notification-row-icon" aria-hidden="true">
        {notification.actor ? (
          <Avatar user={notification.actor} size="md" ariaHidden />
        ) : (
          <span className="notification-type-icon">
            <Icon size={18} />
          </span>
        )}
      </span>

      <div className="notification-row-main">
        <button
          type="button"
          className="notification-title"
          onClick={(event) => {
            event.stopPropagation();
            onOpen(notification);
          }}
        >
          {notification.title}
        </button>
        <p className="notification-message">{notification.message}</p>
        <div className="notification-meta">
          <time dateTime={notification.createdAt} title={formatFullDate(notification.createdAt)}>
            {formatRelativeTime(notification.createdAt)}
          </time>
          {contextParts.map((part) => (
            <span key={part}>{part}</span>
          ))}
        </div>
      </div>

      <div className="notification-row-side">
        {!isRead && <span className="notification-unread-dot" aria-label="Unread" />}
        <span className="notification-actions">
          {!isRead && (
            <button
              type="button"
              className="icon-button notification-action"
              aria-label="Mark as read"
              title="Mark as read"
              disabled={busy}
              onClick={(event) => {
                event.stopPropagation();
                onMarkRead(notification);
              }}
            >
              {busy ? <Spinner size={16} /> : <Check size={17} />}
            </button>
          )}
          <button
            type="button"
            className="icon-button notification-action notification-action--danger"
            aria-label="Delete notification"
            title="Delete notification"
            disabled={busy}
            onClick={(event) => {
              event.stopPropagation();
              onDelete(notification);
            }}
          >
            {busy ? <Spinner size={16} /> : <Trash2 size={16} />}
          </button>
        </span>
      </div>
    </article>
  );
}
