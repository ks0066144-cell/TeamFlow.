import { useState } from "react";
import { AlertTriangle } from "lucide-react";

import { deleteProject } from "../../api/projects.js";
import { getApiError } from "../../utils/errors.js";
import Modal from "../Modal.jsx";
import Spinner from "../Spinner.jsx";
import TeamMark from "../TeamMark.jsx";

export default function DeleteProjectDialog({ project, onClose, onDeleted }) {
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async () => {
    setSubmitting(true);
    setError("");

    try {
      await deleteProject(project.id ?? project._id);
      onDeleted(project);
    } catch (requestError) {
      setError(getApiError(requestError, "We couldn’t delete this project.").message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Delete project"
      description="This permanently removes the project from your team."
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
          <TeamMark name={project.name} />
          <div>
            <p className="confirm-member-name">{project.name}</p>
            <p className="confirm-member-email">{project.team?.name ?? ""}</p>
          </div>
        </div>

        <p className="confirm-copy">
          Its tasks, comments, notifications, and activity history will also be deleted. This
          action cannot be undone.
        </p>

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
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
            Delete project
          </button>
        </div>
      </div>
    </Modal>
  );
}
