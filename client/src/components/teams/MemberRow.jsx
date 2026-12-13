import { ChevronDown, UserMinus } from "lucide-react";

import Avatar from "../Avatar.jsx";
import RoleBadge from "../RoleBadge.jsx";
import Spinner from "../Spinner.jsx";
import { formatDate } from "../../utils/format.js";

export default function MemberRow({
  member,
  isCurrentUser = false,
  canChangeRole = false,
  canRemove = false,
  busy = false,
  pendingRole,
  onRoleChange,
  onRemove,
}) {
  const user = member.user ?? {};
  const roleValue = pendingRole ?? member.role;
  const showRoleSelect = canChangeRole && member.role !== "owner";

  return (
    <li className={`member-row ${busy ? "is-busy" : ""}`}>
      <Avatar user={user} size="md" />
      <div className="member-row-main">
        <div className="member-name-line">
          <p className="member-name">{user.name ?? "Unknown user"}</p>
          {isCurrentUser && <span className="member-you">You</span>}
        </div>
        <p className="member-email">{user.email ?? ""}</p>
        {member.joinedAt && (
          <p className="member-joined">
            Joined {formatDate(member.joinedAt, { year: "numeric" })}
          </p>
        )}
      </div>

      <div className="member-row-actions">
        {busy ? (
          <span className="member-busy" aria-label="Updating member">
            <Spinner size={16} />
          </span>
        ) : showRoleSelect ? (
          <div className="role-select-wrap">
            <select
              className="role-select"
              value={roleValue}
              onChange={(event) => onRoleChange(member, event.target.value)}
              aria-label={`Role for ${user.name ?? "team member"}`}
              disabled={busy}
            >
              <option value="manager">Manager</option>
              <option value="member">Member</option>
            </select>
            <ChevronDown
              className="role-select-chevron"
              size={14}
              aria-hidden="true"
            />
          </div>
        ) : (
          <RoleBadge role={member.role} />
        )}

        {canRemove && !isCurrentUser && (
          <button
            type="button"
            className="icon-button member-remove"
            onClick={() => onRemove(member)}
            disabled={busy}
            aria-label={`Remove ${user.name ?? "member"}`}
            title="Remove member"
          >
            <UserMinus size={17} />
          </button>
        )}
      </div>
    </li>
  );
}
