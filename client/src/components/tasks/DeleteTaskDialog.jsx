import { useState } from "react";
import { AlertTriangle, ListTodo } from "lucide-react";

import { deleteTask } from "../../api/tasks.js";
import { getApiError } from "../../utils/errors.js";
import Modal from "../Modal.jsx";
import Spinner from "../Spinner.jsx";

export default function DeleteTaskDialog({ task, onClose, onDeleted }) {
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async () => {
    setSubmitting(true);
    setError("");

    try {
      await deleteTask(task.id ?? task._id);
      onDeleted(task);
    } catch (requestError) {
      setError(getApiError(requestError, "We couldn’t delete this task.").message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Delete task"
      description="This permanently removes the task from its project."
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
          <span className="project-icon" aria-hidden="true">
            <ListTodo size={17} />
          </span>
          <div>
            <p className="confirm-member-name">{task.title}</p>
            <p className="confirm-member-email">
              {task.project?.name ?? "Project"}
              {task.team?.name ? ` · ${task.team.name}` : ""}
            </p>
          </div>
        </div>

        <p className="confirm-copy">
          Its comments, notifications, and activity history will also be deleted. This action
          cannot be undone.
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
            Delete task
          </button>
        </div>
      </div>
    </Modal>
  );
}
