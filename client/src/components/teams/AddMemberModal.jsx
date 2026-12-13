import { useState } from "react";
import { AlertTriangle, Mail } from "lucide-react";

import { addTeamMember } from "../../api/teams.js";
import { getApiError } from "../../utils/errors.js";
import Modal from "../Modal.jsx";
import Spinner from "../Spinner.jsx";
import SelectField from "../forms/SelectField.jsx";
import TextField from "../forms/TextField.jsx";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AddMemberModal({ team, onClose, onAdded }) {
  const canAddManager = team.currentUserRole === "owner";
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("member");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const nextErrors = {};

    if (!cleanEmail) {
      nextErrors.email = "Enter the person’s email address.";
    } else if (!emailPattern.test(cleanEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!canAddManager && role !== "member") {
      nextErrors.role = "Managers can only add members.";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    setFormError("");

    try {
      const updatedTeam = await addTeamMember(team.id ?? team._id, {
        email: cleanEmail,
        role: canAddManager ? role : "member",
      });
      onAdded(updatedTeam, cleanEmail);
    } catch (requestError) {
      const apiError = getApiError(
        requestError,
        "We couldn’t add this person to the team.",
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
      title="Add a team member"
      description="The person needs an existing TeamFlow account."
      onClose={onClose}
      closeDisabled={submitting}
      size="sm"
    >
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="alert alert--error" role="alert">
            <AlertTriangle size={17} />
            <span>{formError}</span>
          </div>
        )}

        <TextField
          id="member-email"
          label="Email address"
          type="email"
          icon={Mail}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="teammate@example.com"
          autoComplete="email"
          error={errors.email}
          data-autofocus
          required
        />

        {canAddManager ? (
          <SelectField
            id="member-role"
            label="Role"
            value={role}
            onChange={(event) => setRole(event.target.value)}
            error={errors.role}
            hint="Managers can help manage people, projects, and tasks."
          >
            <option value="member">Member</option>
            <option value="manager">Manager</option>
          </SelectField>
        ) : (
          <SelectField
            id="member-role"
            label="Role"
            value="member"
            disabled
            hint="Managers can add people as members. Only the owner can add managers."
          >
            <option value="member">Member</option>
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
            disabled={submitting}
          >
            {submitting && <Spinner size={17} />}
            Add member
          </button>
        </div>
      </form>
    </Modal>
  );
}
