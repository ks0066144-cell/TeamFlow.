import { useState } from "react";
import { AlertTriangle, FolderKanban } from "lucide-react";

import { createProject, updateProject } from "../../api/projects.js";
import { getApiError } from "../../utils/errors.js";
import { toDateInputValue } from "../../utils/format.js";
import Modal from "../Modal.jsx";
import Spinner from "../Spinner.jsx";
import SelectField from "../forms/SelectField.jsx";
import TextField from "../forms/TextField.jsx";
import TextareaField from "../forms/TextareaField.jsx";

const PROJECT_STATUSES = [
  { value: "planning", label: "Planning" },
  { value: "active", label: "Active" },
  { value: "on_hold", label: "On hold" },
  { value: "completed", label: "Completed" },
];

const getTeamId = (team) => team?.id ?? team?._id ?? team;

const toIsoDate = (value) => (value ? `${value}T00:00:00.000Z` : undefined);

export default function ProjectFormModal({
  mode = "create",
  project,
  teams = [],
  defaultTeamId = "",
  onClose,
  onSaved,
}) {
  const isEdit = mode === "edit";
  const [teamId, setTeamId] = useState(() =>
    isEdit ? getTeamId(project?.team) ?? "" : defaultTeamId || getTeamId(teams[0]) || "",
  );
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [status, setStatus] = useState(project?.status ?? "planning");
  const [startDate, setStartDate] = useState(() =>
    toDateInputValue(project?.startDate ?? new Date().toISOString()),
  );
  const [deadline, setDeadline] = useState(() => toDateInputValue(project?.deadline ?? ""));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const hasNoManageableTeam = !isEdit && teams.length === 0;

  const validate = () => {
    const nextErrors = {};

    if (!isEdit && !teamId) {
      nextErrors.team = "Choose a team for this project.";
    }

    if (name.trim().length < 2 || name.trim().length > 100) {
      nextErrors.name = "Project name must be between 2 and 100 characters.";
    }

    if (description.trim().length > 2000) {
      nextErrors.description = "Description cannot exceed 2000 characters.";
    }

    if (!PROJECT_STATUSES.some((item) => item.value === status)) {
      nextErrors.status = "Choose a valid project status.";
    }

    if (!deadline) {
      nextErrors.deadline = "A deadline is required.";
    }

    if (startDate && deadline && deadline < startDate) {
      nextErrors.deadline = "Deadline must be on or after the start date.";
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
        status,
        startDate: toIsoDate(startDate),
        deadline: toIsoDate(deadline),
      };

      const savedProject = isEdit
        ? await updateProject(project.id ?? project._id, details)
        : await createProject({ ...details, team: teamId });

      onSaved(savedProject);
    } catch (requestError) {
      const apiError = getApiError(
        requestError,
        isEdit ? "We couldn’t update this project." : "We couldn’t create this project.",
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
      title={isEdit ? "Edit project" : "Create a new project"}
      description={
        isEdit
          ? "Keep the project name, status, and dates up to date."
          : "Give your team a clear goal, owner team, and deadline."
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

        {hasNoManageableTeam && (
          <div className="alert alert--warning" role="alert">
            <AlertTriangle size={17} />
            <span>
              You need an owner or manager role in a team before you can create a project in it.
            </span>
          </div>
        )}

        {!isEdit && (
          <SelectField
            id="create-project-team"
            label="Team"
            value={teamId}
            onChange={(event) => setTeamId(event.target.value)}
            error={errors.team}
            required
            disabled={hasNoManageableTeam}
          >
            <option value="" disabled>
              Select a team…
            </option>
            {teams.map((team) => (
              <option key={getTeamId(team)} value={getTeamId(team)}>
                {team.name}
              </option>
            ))}
          </SelectField>
        )}

        <TextField
          id={isEdit ? "edit-project-name" : "create-project-name"}
          label="Project name"
          icon={FolderKanban}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Mobile app launch"
          maxLength={100}
          error={errors.name}
          data-autofocus
          required
        />

        <TextareaField
          id={isEdit ? "edit-project-description" : "create-project-description"}
          label="Description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What does success look like for this project?"
          rows={4}
          maxLength={2000}
          error={errors.description}
          hint={`${description.length}/2000 characters`}
        />

        <div className="project-form-grid">
          <SelectField
            id={isEdit ? "edit-project-status" : "create-project-status"}
            label="Status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            error={errors.status}
          >
            {PROJECT_STATUSES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </SelectField>

          <TextField
            id={isEdit ? "edit-project-start-date" : "create-project-start-date"}
            label="Start date"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            error={errors.startDate}
          />

          <TextField
            id={isEdit ? "edit-project-deadline" : "create-project-deadline"}
            label="Deadline"
            type="date"
            value={deadline}
            onChange={(event) => setDeadline(event.target.value)}
            error={errors.deadline}
            required
          />
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || hasNoManageableTeam}
          >
            {submitting && <Spinner size={17} />}
            {isEdit ? "Save changes" : "Create project"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
