import { useEffect, useState } from "react";
import { AlertTriangle, ListTodo } from "lucide-react";

import { createTask, updateTask } from "../../api/tasks.js";
import { getTeam } from "../../api/teams.js";
import { useAuth } from "../../context/auth-context.js";
import { getApiError } from "../../utils/errors.js";
import { toDateInputValue } from "../../utils/format.js";
import Modal from "../Modal.jsx";
import Spinner from "../Spinner.jsx";
import SelectField from "../forms/SelectField.jsx";
import TextField from "../forms/TextField.jsx";
import TextareaField from "../forms/TextareaField.jsx";

const TASK_STATUSES = [
  { value: "todo", label: "To do" },
  { value: "in_progress", label: "In progress" },
  { value: "in_review", label: "In review" },
  { value: "completed", label: "Completed" },
];

const TASK_PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const getId = (value) => value?.id ?? value?._id ?? value;

export default function TaskFormModal({
  mode = "create",
  task,
  projects = [],
  defaultProjectId = "",
  onClose,
  onSaved,
}) {
  const { user } = useAuth();
  const currentUserId = user?.id ?? user?._id;
  const isEdit = mode === "edit";

  const [projectId, setProjectId] = useState(() =>
    isEdit ? getId(task?.project) ?? "" : defaultProjectId || getId(projects[0]) || "",
  );
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [status, setStatus] = useState(task?.status ?? "todo");
  const [priority, setPriority] = useState(task?.priority ?? "medium");
  const [dueDate, setDueDate] = useState(() => toDateInputValue(task?.dueDate ?? ""));
  const [assigneeId, setAssigneeId] = useState(() => getId(task?.assignee) ?? "");
  const [members, setMembers] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selectedProject = projects.find((project) => getId(project) === projectId);
  const teamId = isEdit ? getId(task?.team) : getId(selectedProject?.team);
  const isMemberRole = isEdit
    ? task?.currentUserRole === "member"
    : selectedProject?.currentUserRole === "member";
  const hasNoProject = !isEdit && projects.length === 0;

  // Assignee options come from the project team's members. Members may only
  // assign tasks to themselves (enforced by the API), so narrow the list.
  useEffect(() => {
    if (!teamId) {
      return undefined;
    }

    let cancelled = false;

    const loadMembers = async () => {
      try {
        const team = await getTeam(teamId);
        if (!cancelled) {
          const teamMembers = (team.members ?? []).map((member) => member.user).filter(Boolean);
          setMembers(teamMembers);
        }
      } catch {
        if (!cancelled) {
          setMembers([]);
        }
      }
    };

    loadMembers();

    return () => {
      cancelled = true;
    };
  }, [teamId]);

  // Keep the assignee valid when the project (and therefore the team) changes:
  // an assignee who is not on the loaded member list falls back to Unassigned.
  const effectiveAssigneeId =
    assigneeId && members.length > 0 && !members.some((member) => getId(member) === assigneeId)
      ? ""
      : assigneeId;

  const visibleMembers = isMemberRole
    ? members.filter((member) => getId(member) === currentUserId)
    : members;

  const validate = () => {
    const nextErrors = {};

    if (!isEdit && !projectId) {
      nextErrors.project = "Choose a project for this task.";
    }

    if (title.trim().length < 2 || title.trim().length > 140) {
      nextErrors.title = "Task title must be between 2 and 140 characters.";
    }

    if (description.trim().length > 2000) {
      nextErrors.description = "Description cannot exceed 2000 characters.";
    }

    if (!TASK_STATUSES.some((item) => item.value === status)) {
      nextErrors.status = "Choose a valid task status.";
    }

    if (!TASK_PRIORITIES.some((item) => item.value === priority)) {
      nextErrors.priority = "Choose a valid priority.";
    }

    if (effectiveAssigneeId && isMemberRole && effectiveAssigneeId !== currentUserId) {
      nextErrors.assignee = "Members can only assign tasks to themselves.";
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
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        assignee: effectiveAssigneeId || null,
        dueDate: dueDate ? `${dueDate}T00:00:00.000Z` : null,
      };

      const savedTask = isEdit
        ? await updateTask(task.id ?? task._id, details)
        : await createTask({ ...details, project: projectId });

      onSaved(savedTask);
    } catch (requestError) {
      const apiError = getApiError(
        requestError,
        isEdit ? "We couldn’t update this task." : "We couldn’t create this task.",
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
      title={isEdit ? "Edit task" : "Create a new task"}
      description={
        isEdit
          ? "Update the title, status, priority, assignee, or due date."
          : "Add a task to a project and assign it to a teammate."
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

        {hasNoProject && (
          <div className="alert alert--warning" role="alert">
            <AlertTriangle size={17} />
            <span>You need a project before you can create a task. Create a project first.</span>
          </div>
        )}

        {!isEdit && (
          <SelectField
            id="create-task-project"
            label="Project"
            value={projectId}
            onChange={(event) => {
              setProjectId(event.target.value);
              setAssigneeId("");
            }}
            error={errors.project}
            required
            disabled={hasNoProject}
          >
            <option value="" disabled>
              Select a project…
            </option>
            {projects.map((project) => (
              <option key={getId(project)} value={getId(project)}>
                {project.name}
                {project.team?.name ? ` — ${project.team.name}` : ""}
              </option>
            ))}
          </SelectField>
        )}

        <TextField
          id={isEdit ? "edit-task-title" : "create-task-title"}
          label="Task title"
          icon={ListTodo}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Draft the launch announcement"
          maxLength={140}
          error={errors.title}
          data-autofocus
          required
        />

        <TextareaField
          id={isEdit ? "edit-task-description" : "create-task-description"}
          label="Description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Anything your teammates should know before starting?"
          rows={4}
          maxLength={2000}
          error={errors.description}
          hint={`${description.length}/2000 characters`}
        />

        <div className="task-form-grid">
          <SelectField
            id={isEdit ? "edit-task-status" : "create-task-status"}
            label="Status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            error={errors.status}
          >
            {TASK_STATUSES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </SelectField>

          <SelectField
            id={isEdit ? "edit-task-priority" : "create-task-priority"}
            label="Priority"
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
            error={errors.priority}
          >
            {TASK_PRIORITIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </SelectField>

          <TextField
            id={isEdit ? "edit-task-due-date" : "create-task-due-date"}
            label="Due date"
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
            error={errors.dueDate}
          />
        </div>

        <SelectField
          id={isEdit ? "edit-task-assignee" : "create-task-assignee"}
          label="Assignee"
          value={effectiveAssigneeId}
          onChange={(event) => setAssigneeId(event.target.value)}
          error={errors.assignee}
          hint={
            isMemberRole ? "As a member you can only assign tasks to yourself." : undefined
          }
          disabled={!isEdit && !projectId}
        >
          <option value="">Unassigned</option>
          {visibleMembers.map((member) => (
            <option key={getId(member)} value={getId(member)}>
              {member.name}
              {getId(member) === currentUserId ? " (you)" : ""}
            </option>
          ))}
        </SelectField>

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting || hasNoProject}>
            {submitting && <Spinner size={17} />}
            {isEdit ? "Save changes" : "Create task"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
