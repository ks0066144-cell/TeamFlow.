import { useState } from "react";
import { AlertTriangle } from "lucide-react";

import { removeTeamMember } from "../../api/teams.js";
import { getApiError } from "../../utils/errors.js";
import Avatar from "../Avatar.jsx";
import Modal from "../Modal.jsx";
import Spinner from "../Spinner.jsx";

export default function RemoveMemberDialog({ team, member, onClose, onRemoved }) {
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const user = member.user ?? {};
  const memberId = user.id ?? user._id ?? user;

  const handleConfirm = async () => {
    setSubmitting(true);
    setError("");

    try {
      const updatedTeam = await removeTeamMember(team.id ?? team._id, memberId);
      onRemoved(updatedTeam, user.name ?? "member");
    } catch (requestError) {
      setError(
        getApiError(requestError, "We couldn’t remove this member.").message,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Remove member"
      description="This person will lose access to this team immediately."
      onClose={onClose}
      closeDisabled={submitting}
      size="sm"
    >
      <div className="modal-form">
        {error && (
          <div className="alert alert--error" role="alert">
            <AlertTriangle size={17} />
            <span>{error}</span>
          </div>
        )}

        <div className="confirm-member">
          <Avatar user={user} size="lg" />
          <div>
            <p className="confirm-member-name">{user.name ?? "Unknown user"}</p>
            <p className="confirm-member-email">{user.email ?? ""}</p>
          </div>
        </div>

        <p className="confirm-copy">
          Their assigned tasks in this team will be unassigned. This action
          cannot be undone from here — you can add them again later by email.
        </p>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={submitting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={handleConfirm}
            disabled={submitting}
            data-autofocus
          >
            {submitting && <Spinner size={17} />}
            Remove member
          </button>
        </div>
      </div>
    </Modal>
  );
}
