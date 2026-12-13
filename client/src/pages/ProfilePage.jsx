import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  KeyRound,
  Mail,
  Palette,
  Save,
  UserRound,
  WifiOff,
  X,
} from "lucide-react";

import Avatar from "../components/Avatar.jsx";
import Spinner from "../components/Spinner.jsx";
import PasswordField from "../components/forms/PasswordField.jsx";
import TextField from "../components/forms/TextField.jsx";
import TextareaField from "../components/forms/TextareaField.jsx";
import { changePassword, getProfile, updateProfile } from "../api/users.js";
import { useAuth } from "../context/auth-context.js";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { getApiError } from "../utils/errors.js";
import { formatFullDate } from "../utils/format.js";

const AVATAR_COLORS = [
  "#6366f1",
  "#0ea5e9",
  "#8b5cf6",
  "#14b8a6",
  "#f59e0b",
  "#ec4899",
  "#22c55e",
  "#f97316",
  "#ef4444",
  "#64748b",
];

const PREFERENCE_OPTIONS = [
  {
    key: "taskAssigned",
    label: "Task assignments",
    description: "When someone assigns a task to you.",
  },
  {
    key: "taskStatusChanged",
    label: "Task status changes",
    description: "When a task you created or are assigned to changes status.",
  },
  {
    key: "comments",
    label: "Comments",
    description: "When someone comments on a task assigned to you or created by you.",
  },
  {
    key: "projectUpdates",
    label: "Project updates",
    description: "When a project in your teams is edited.",
  },
  {
    key: "teamUpdates",
    label: "Team updates",
    description: "When team members are added, removed, or roles change.",
  },
];

const DEFAULT_PREFERENCES = {
  taskAssigned: true,
  taskStatusChanged: true,
  comments: true,
  projectUpdates: true,
  teamUpdates: true,
};

function ProfileSkeleton() {
  return (
    <div className="profile-page" aria-busy="true" aria-live="polite">
      <div className="panel profile-hero-panel">
        <span className="skeleton skeleton--avatar skeleton--avatar-lg" />
        <div className="skeleton-stack">
          <span className="skeleton skeleton--title" />
          <span className="skeleton skeleton--line" />
        </div>
      </div>
      {[0, 1, 2].map((item) => (
        <div className="panel" key={item}>
          <span className="skeleton skeleton--heading" />
          <span className="skeleton skeleton--card-line" />
          <span className="skeleton skeleton--card-line" />
          <span className="skeleton skeleton--card-line skeleton--card-line-short" />
        </div>
      ))}
    </div>
  );
}

export default function ProfilePage() {
  const { updateUser } = useAuth();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);
  const [feedback, setFeedback] = useState(null);

  // Profile details form
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarColor, setAvatarColor] = useState("#6366f1");
  const [profileErrors, setProfileErrors] = useState({});
  const [profileSaving, setProfileSaving] = useState(false);

  // Notification preferences form
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [preferencesSaving, setPreferencesSaving] = useState(false);

  // Change password form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordSaving, setPasswordSaving] = useState(false);

  useDocumentTitle("Profile");

  const applyProfile = (user) => {
    setProfile(user);
    setName(user.name ?? "");
    setBio(user.bio ?? "");
    setAvatarColor(user.avatarColor ?? "#6366f1");
    setPreferences({ ...DEFAULT_PREFERENCES, ...(user.notificationPreferences ?? {}) });
  };

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const user = await getProfile();
        if (!cancelled) {
          applyProfile(user);
          setLoadError("");
        }
      } catch (requestError) {
        if (!cancelled) {
          const apiError = getApiError(requestError, "We couldn’t load your profile.");
          if (apiError.status !== 401) {
            setLoadError(apiError.message);
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  useEffect(() => {
    if (!feedback) {
      return undefined;
    }

    const timer = window.setTimeout(() => setFeedback(null), 6000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const showFeedback = (type, message) => setFeedback({ type, message });

  const validateProfile = () => {
    const errors = {};

    if (name.trim().length < 2 || name.trim().length > 80) {
      errors.name = "Name must be between 2 and 80 characters.";
    }
    if (bio.trim().length > 500) {
      errors.bio = "Bio cannot exceed 500 characters.";
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(avatarColor)) {
      errors.avatarColor = "Choose a valid color.";
    }

    setProfileErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();

    if (!validateProfile()) {
      return;
    }

    setProfileSaving(true);

    try {
      const updatedUser = await updateProfile({
        name: name.trim(),
        bio: bio.trim(),
        avatarColor,
      });
      applyProfile(updatedUser);
      updateUser(updatedUser);
      showFeedback("success", "Profile updated.");
    } catch (requestError) {
      const apiError = getApiError(requestError, "We couldn’t update your profile.");
      if (Object.keys(apiError.fieldErrors).length > 0) {
        setProfileErrors(apiError.fieldErrors);
      } else {
        showFeedback("error", apiError.message);
      }
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSavePreferences = async (event) => {
    event.preventDefault();
    setPreferencesSaving(true);

    try {
      const updatedUser = await updateProfile({ notificationPreferences: preferences });
      applyProfile(updatedUser);
      updateUser(updatedUser);
      showFeedback("success", "Notification preferences saved.");
    } catch (requestError) {
      showFeedback(
        "error",
        getApiError(requestError, "We couldn’t save your preferences.").message,
      );
    } finally {
      setPreferencesSaving(false);
    }
  };

  const validatePasswordForm = () => {
    const errors = {};

    if (!currentPassword) {
      errors.currentPassword = "Enter your current password.";
    }

    if (!newPassword) {
      errors.newPassword = "Enter a new password.";
    } else if (newPassword.length < 8 || newPassword.length > 72) {
      errors.newPassword = "Use between 8 and 72 characters.";
    } else if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      errors.newPassword = "Include at least one letter and one number.";
    } else if (currentPassword && newPassword === currentPassword) {
      errors.newPassword = "New password must be different from your current password.";
    }

    if (!confirmPassword) {
      errors.confirmPassword = "Confirm your new password.";
    } else if (confirmPassword !== newPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    setPasswordErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChangePassword = async (event) => {
    event.preventDefault();

    if (!validatePasswordForm()) {
      return;
    }

    setPasswordSaving(true);

    try {
      const updatedUser = await changePassword({ currentPassword, newPassword });
      applyProfile(updatedUser);
      updateUser(updatedUser);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordErrors({});
      showFeedback(
        "success",
        "Password updated. Other sessions have been signed out.",
      );
    } catch (requestError) {
      const apiError = getApiError(requestError, "We couldn’t change your password.");
      if (Object.keys(apiError.fieldErrors).length > 0) {
        setPasswordErrors(apiError.fieldErrors);
      } else {
        showFeedback("error", apiError.message);
      }
    } finally {
      setPasswordSaving(false);
    }
  };

  if (loading && !profile) {
    return <ProfileSkeleton />;
  }

  if (loadError && !profile) {
    return (
      <div className="profile-page">
        <section className="panel dashboard-error">
          <span className="dashboard-error-icon" aria-hidden="true">
            <WifiOff size={25} />
          </span>
          <div>
            <h2>We couldn’t load your profile</h2>
            <p>{loadError}</p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setReloadToken((token) => token + 1)}
          >
            Try again
          </button>
        </section>
      </div>
    );
  }

  if (!profile) {
    return null;
  }

  return (
    <div className="profile-page">
      <header className="page-heading">
        <div>
          <span className="page-eyebrow">Account</span>
          <h1>Profile</h1>
          <p>Your name, avatar, notification choices, and password.</p>
        </div>
      </header>

      {feedback && (
        <div
          className={`alert alert--${feedback.type} team-feedback`}
          role={feedback.type === "error" ? "alert" : "status"}
        >
          {feedback.type === "error" ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
          <span>{feedback.message}</span>
          <button
            type="button"
            className="alert-close"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <section className="panel profile-hero-panel" aria-label="Profile summary">
        <Avatar user={{ name, avatarColor }} size="lg" />
        <div className="profile-hero-copy">
          <h2>{profile.name}</h2>
          <p>{profile.email}</p>
          <p className="profile-hero-meta">
            Member since{" "}
            {profile.createdAt ? formatFullDate(profile.createdAt) : "—"}
            {profile.lastLoginAt
              ? ` · Last login ${formatFullDate(profile.lastLoginAt)}`
              : ""}
          </p>
        </div>
      </section>

      <div className="profile-grid">
        <div className="profile-main">
          <section className="panel" aria-labelledby="profile-details-heading">
            <div className="panel-header">
              <div>
                <h2 id="profile-details-heading">Profile details</h2>
                <p>Shown to your teammates across TeamFlow.</p>
              </div>
              <UserRound size={18} className="project-progress-icon" aria-hidden="true" />
            </div>

            <form className="modal-form" onSubmit={handleSaveProfile} noValidate>
              <TextField
                id="profile-name"
                label="Name"
                icon={UserRound}
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                error={profileErrors.name}
                required
              />

              <TextField
                id="profile-email"
                label="Email"
                icon={Mail}
                value={profile.email}
                readOnly
                disabled
                hint="Your email address can’t be changed here."
              />

              <TextareaField
                id="profile-bio"
                label="Bio"
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                placeholder="What do you work on?"
                rows={3}
                maxLength={500}
                error={profileErrors.bio}
                hint={`${bio.length}/500 characters`}
              />

              <div className="field">
                <span className="field-label" id="profile-avatar-color-label">
                  <Palette size={14} aria-hidden="true" /> Avatar color
                </span>
                <div className="avatar-color-picker" role="group" aria-labelledby="profile-avatar-color-label">
                  {AVATAR_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`avatar-swatch ${avatarColor.toLowerCase() === color ? "is-selected" : ""}`}
                      style={{ "--swatch-color": color }}
                      aria-label={`Use avatar color ${color}`}
                      aria-pressed={avatarColor.toLowerCase() === color}
                      onClick={() => setAvatarColor(color)}
                    />
                  ))}
                  <label className="avatar-color-custom" title="Custom color">
                    <span className="sr-only">Custom avatar color</span>
                    <input
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(avatarColor) ? avatarColor : "#6366f1"}
                      onChange={(event) => setAvatarColor(event.target.value)}
                      aria-label="Custom avatar color"
                    />
                  </label>
                </div>
                {profileErrors.avatarColor && (
                  <p className="field-error">{profileErrors.avatarColor}</p>
                )}
              </div>

              <div className="modal-actions profile-actions">
                <button type="submit" className="btn btn-primary" disabled={profileSaving}>
                  {profileSaving ? <Spinner size={16} /> : <Save size={16} />}
                  Save profile
                </button>
              </div>
            </form>
          </section>

          <section className="panel" aria-labelledby="profile-security-heading">
            <div className="panel-header">
              <div>
                <h2 id="profile-security-heading">Password</h2>
                <p>Changing your password signs out your other sessions.</p>
              </div>
              <KeyRound size={18} className="project-progress-icon" aria-hidden="true" />
            </div>

            <form className="modal-form" onSubmit={handleChangePassword} noValidate>
              <PasswordField
                id="profile-current-password"
                label="Current password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                error={passwordErrors.currentPassword}
                autoComplete="current-password"
                required
              />
              <PasswordField
                id="profile-new-password"
                label="New password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                error={passwordErrors.newPassword}
                hint="Between 8 and 72 characters, with at least one letter and one number."
                autoComplete="new-password"
                required
              />
              <PasswordField
                id="profile-confirm-password"
                label="Confirm new password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                error={passwordErrors.confirmPassword}
                autoComplete="new-password"
                required
              />

              <div className="modal-actions profile-actions">
                <button type="submit" className="btn btn-primary" disabled={passwordSaving}>
                  {passwordSaving ? <Spinner size={16} /> : <KeyRound size={16} />}
                  Change password
                </button>
              </div>
            </form>
          </section>
        </div>

        <aside className="profile-sidebar">
          <section className="panel" aria-labelledby="profile-notifications-heading">
            <div className="panel-header">
              <div>
                <h2 id="profile-notifications-heading">Notifications</h2>
                <p>Choose what TeamFlow notifies you about.</p>
              </div>
              <Bell size={18} className="project-progress-icon" aria-hidden="true" />
            </div>

            <form onSubmit={handleSavePreferences}>
              <ul className="preference-list">
                {PREFERENCE_OPTIONS.map((option) => {
                  const enabled = preferences[option.key] !== false;
                  return (
                    <li className="preference-row" key={option.key}>
                      <div className="preference-copy">
                        <span className="preference-label">{option.label}</span>
                        <span className="preference-description">{option.description}</span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        aria-label={option.label}
                        className={`preference-switch ${enabled ? "is-on" : ""}`}
                        onClick={() =>
                          setPreferences((current) => ({
                            ...current,
                            [option.key]: !enabled,
                          }))
                        }
                      >
                        <span className="preference-switch-thumb" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div className="modal-actions profile-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={preferencesSaving}
                >
                  {preferencesSaving ? <Spinner size={16} /> : <Save size={16} />}
                  Save preferences
                </button>
              </div>
            </form>
          </section>

          <section className="panel" aria-labelledby="profile-account-heading">
            <div className="panel-header">
              <div>
                <h2 id="profile-account-heading">Account</h2>
                <p>Read-only account information.</p>
              </div>
            </div>
            <dl className="team-meta-list">
              <div className="team-meta-row">
                <dt>Email</dt>
                <dd>{profile.email}</dd>
              </div>
              <div className="team-meta-row">
                <dt>Member since</dt>
                <dd>
                  {profile.createdAt
                    ? formatFullDate(profile.createdAt)
                    : "—"}
                </dd>
              </div>
              <div className="team-meta-row">
                <dt>Last login</dt>
                <dd>
                  {profile.lastLoginAt ? formatFullDate(profile.lastLoginAt) : "—"}
                </dd>
              </div>
              <div className="team-meta-row">
                <dt>User ID</dt>
                <dd className="team-meta-id">{profile.id ?? profile._id}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
