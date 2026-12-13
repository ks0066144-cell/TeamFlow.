import { useState } from "react";
import { AlertTriangle, Building2 } from "lucide-react";

import { createTeam, updateTeam } from "../../api/teams.js";
import { getApiError } from "../../utils/errors.js";
import Modal from "../Modal.jsx";
import Spinner from "../Spinner.jsx";
import TextField from "../forms/TextField.jsx";
import TextareaField from "../forms/TextareaField.jsx";

export default function TeamFormModal({ mode = "create", team, onClose, onSaved }) {
  const isEdit = mode === "edit";
  const [name, setName] = useState(team?.name ?? "");
  const [description, setDescription] = useState(team?.description ?? "");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const nextErrors = {};
    const cleanName = name.trim();

    if (cleanName.length < 2 || cleanName.length > 80) {
      nextErrors.name = "Team name must be between 2 and 80 characters.";
    }

    if (description.trim().length > 500) {
      nextErrors.description = "Description cannot exceed 500 characters.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!validate()) {
      return;
    }

    setSubmitting(true);
    setFormError("");

    try {
      const details = {
        name: name.trim(),
        description: description.trim(),
      };
      const savedTeam = isEdit
        ? await updateTeam(team.id ?? team._id, details)
        : await createTeam(details);

      onSaved(savedTeam);
    } catch (requestError) {
      const apiError = getApiError(
        requestError,
        isEdit
          ? "We couldn’t update this team."
          : "We couldn’t create this team.",
      );

      if (Object.keys(apiError.fieldErrors).length > 0) {
        setErrors(apiError.fieldErrors);
      } else {
        setFormError(apiError.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={isEdit ? "Edit team" : "Create a new team"}
      description={
        isEdit
          ? "Keep the team name and brief up to date."
          : "Give your group a clear name and a short description."
      }
      onClose={onClose}
      closeDisabled={submitting}
    >
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="alert alert--error" role="alert">
            <AlertTriangle size={17} />
            <span>{formError}</span>
          </div>
        )}

        <TextField
          id={isEdit ? "edit-team-name" : "create-team-name"}
          label="Team name"
          icon={Building2}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Product design"
          maxLength={80}
          error={errors.name}
          data-autofocus
          required
        />

        <TextareaField
          id={isEdit ? "edit-team-description" : "create-team-description"}
          label="Description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What does this team work on?"
          rows={4}
          maxLength={500}
          error={errors.description}
          hint={`${description.length}/500 characters`}
        />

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
            disabled={submitting}
          >
            {submitting && <Spinner size={17} />}
            {isEdit ? "Save changes" : "Create team"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
