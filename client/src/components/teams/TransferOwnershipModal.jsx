import { useState } from "react";
import { AlertTriangle, Crown } from "lucide-react";

import { transferTeamOwnership } from "../../api/teams.js";
import { getApiError } from "../../utils/errors.js";
import Modal from "../Modal.jsx";
import Spinner from "../Spinner.jsx";
import SelectField from "../forms/SelectField.jsx";

const getUserId = (member) =>
  member.user?.id ?? member.user?._id ?? member.user;

export default function TransferOwnershipModal({
  team,
  onClose,
  onTransferred,
}) {
  const candidates = (team.members ?? []).filter(
    (member) => member.role !== "owner",
  );
  const [targetId, setTargetId] = useState("");
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!targetId) {
      setFieldError("Choose the member who will become the new owner.");
      return;
    }

    setSubmitting(true);
    setError("");
    setFieldError("");

    try {
      const updatedTeam = await transferTeamOwnership(
        team.id ?? team._id,
        targetId,
      );
      const target = candidates.find(
        (member) => getUserId(member) === targetId,
      );
      onTransferred(updatedTeam, target?.user?.name ?? "the new owner");
    } catch (requestError) {
      const apiError = getApiError(
        requestError,
        "We couldn’t transfer ownership.",
      );

      if (apiError.fieldErrors.userId) {
        setFieldError(apiError.fieldErrors.userId);
      } else {
        setError(apiError.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Transfer ownership"
      description="Choose who will own this team from now on."
      onClose={onClose}
      closeDisabled={submitting}
      size="sm"
    >
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="alert alert--error" role="alert">
            <AlertTriangle size={17} />
            <span>{error}</span>
          </div>
        )}

        <div className="alert alert--warning transfer-warning">
          <Crown size={17} />
          <span>
            The new owner gets full control. You will become a manager and
            keep your other permissions.
          </span>
        </div>

        {candidates.length === 0 ? (
          <p className="confirm-copy">
            Add another member first — ownership can only be transferred to an
            existing team member.
          </p>
        ) : (
          <SelectField
            id="transfer-owner"
            label="New owner"
            value={targetId}
            onChange={(event) => setTargetId(event.target.value)}
            error={fieldError}
          >
            <option value="" disabled>
              Select a member…
            </option>
            {candidates.map((member) => {
              const id = getUserId(member);
              return (
                <option key={id} value={id}>
                  {(member.user?.name ?? "Unknown user") +
                    (member.user?.email ? ` (${member.user.email})` : "")}
                </option>
              );
            })}
          </SelectField>
        )}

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
            type="submit"
            className="btn btn-primary"
            disabled={submitting || candidates.length === 0}
          >
            {submitting && <Spinner size={17} />}
            Transfer ownership
          </button>
        </div>
      </form>
    </Modal>
  );
}
