import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Crown,
  FolderKanban,
  Pencil,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  UsersRound,
  WifiOff,
  X,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";

import Avatar from "../components/Avatar.jsx";
import RoleBadge from "../components/RoleBadge.jsx";
import TeamMark from "../components/TeamMark.jsx";
import AddMemberModal from "../components/teams/AddMemberModal.jsx";
import MemberRow from "../components/teams/MemberRow.jsx";
import RemoveMemberDialog from "../components/teams/RemoveMemberDialog.jsx";
import TeamDetailSkeleton from "../components/teams/TeamDetailSkeleton.jsx";
import TeamFormModal from "../components/teams/TeamFormModal.jsx";
import TransferOwnershipModal from "../components/teams/TransferOwnershipModal.jsx";
import { getTeam, updateTeamMemberRole } from "../api/teams.js";
import { useAuth } from "../context/auth-context.js";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { getApiError } from "../utils/errors.js";
import { formatDate } from "../utils/format.js";

const ROLE_RANK = { owner: 0, manager: 1, member: 2 };
const MANAGER_ROLES = ["owner", "manager"];

const getUserId = (member) =>
  member.user?.id ?? member.user?._id ?? member.user;

const plural = (count, singular, pluralForm = `${singular}s`) =>
  `${count} ${count === 1 ? singular : pluralForm}`;

export default function TeamDetailPage() {
  const { teamId } = useParams();
  const { user } = useAuth();
  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState(null);
  const [pendingRoles, setPendingRoles] = useState({});
  const [busyMemberId, setBusyMemberId] = useState(null);

  useDocumentTitle(team ? team.name : "Team details");

  const applyTeamUpdate = useCallback((updatedTeam) => {
    setTeam((current) => ({
      ...current,
      ...updatedTeam,
      projectCount: current?.projectCount ?? updatedTeam.projectCount ?? 0,
    }));
  }, []);

  const fetchTeam = useCallback(async () => {
    const data = await getTeam(teamId);
    setTeam(data);
    setLoadError("");
    return data;
  }, [teamId]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await getTeam(teamId);
        if (!cancelled) {
          setTeam(data);
          setLoadError("");
        }
      } catch (requestError) {
        if (!cancelled) {
          const apiError = getApiError(
            requestError,
            "We couldn’t load this team.",
          );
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
  }, [teamId]);

  useEffect(() => {
    if (!feedback) {
      return undefined;
    }

    const timer = window.setTimeout(() => setFeedback(null), 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const handleRetry = async () => {
    setLoading(true);
    setLoadError("");

    try {
      await fetchTeam();
    } catch (requestError) {
      const apiError = getApiError(
        requestError,
        "We couldn’t load this team.",
      );
      if (apiError.status !== 401) {
        setLoadError(apiError.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const showFeedback = (type, message) => setFeedback({ type, message });

  const handleRoleChange = async (member, nextRole) => {
    const memberId = getUserId(member);
    if (!nextRole || nextRole === member.role) {
      return;
    }

    setPendingRoles((current) => ({ ...current, [memberId]: nextRole }));
    setBusyMemberId(memberId);
    setFeedback(null);

    try {
      const updatedTeam = await updateTeamMemberRole(team.id, memberId, nextRole);
      applyTeamUpdate(updatedTeam);
      showFeedback(
        "success",
        `${member.user?.name ?? "Member"} is now a ${nextRole}.`,
      );
    } catch (requestError) {
      showFeedback(
        "error",
        getApiError(requestError, "We couldn’t update this role.").message,
      );
    } finally {
      setPendingRoles((current) => {
        const next = { ...current };
        delete next[memberId];
        return next;
      });
      setBusyMemberId(null);
    }
  };

  if (loading && !team) {
    return <TeamDetailSkeleton />;
  }

  if (loadError && !team) {
    return (
      <div className="team-detail-page">
        <nav className="team-breadcrumbs" aria-label="Breadcrumb">
          <Link to="/teams" className="team-back-link">
            <ArrowLeft size={15} />
            All teams
          </Link>
        </nav>
        <section className="panel dashboard-error">
          <span className="dashboard-error-icon" aria-hidden="true">
            <WifiOff size={25} />
          </span>
          <div>
            <h2>Team not available</h2>
            <p>{loadError}</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={handleRetry}>
            <RefreshCw size={17} />
            Try again
          </button>
        </section>
      </div>
    );
  }

  if (!team) {
    return null;
  }

  const role = team.currentUserRole;
  const currentUserId = user?.id ?? user?._id;
  const isOwner = role === "owner";
  const canManageTeam = MANAGER_ROLES.includes(role);
  const memberCount = team.memberCount ?? team.members?.length ?? 0;
  const projectCount = team.projectCount ?? 0;

  const members = [...(team.members ?? [])].sort(
    (a, b) => (ROLE_RANK[a.role] ?? 3) - (ROLE_RANK[b.role] ?? 3),
  );

  const canRemoveMember = (member) => {
    const memberId = getUserId(member);
    if (!memberId || memberId === currentUserId) return false;
    if (member.role === "owner") return false;
    if (isOwner) return true;
    return role === "manager" && member.role === "member";
  };

  return (
    <div className="team-detail-page">
      <nav className="team-breadcrumbs" aria-label="Breadcrumb">
        <Link to="/teams" className="team-back-link">
          <ArrowLeft size={15} />
          All teams
        </Link>
      </nav>

      <header className="team-hero">
        <div className="team-hero-main">
          <TeamMark name={team.name} size="xl" />
          <div className="team-hero-copy">
            <div className="team-title-line">
              <h1>{team.name}</h1>
              <RoleBadge role={role} />
            </div>
            <p>
              {team.description ||
                "No description yet. Add one so everyone knows what this team focuses on."}
            </p>
            <div className="team-hero-meta">
              <span>
                <UsersRound size={15} />
                {plural(memberCount, "member")}
              </span>
              <span>
                <FolderKanban size={15} />
                {plural(projectCount, "project")}
              </span>
              <span>
                <CalendarDays size={15} />
                Created{" "}
                {formatDate(team.createdAt, { year: "numeric" })}
              </span>
            </div>
          </div>
        </div>

        {canManageTeam && (
          <div className="team-hero-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setEditOpen(true)}
            >
              <Pencil size={16} />
              Edit team
            </button>
          </div>
        )}
      </header>

      {feedback && (
        <div
          className={`alert alert--${feedback.type} team-feedback`}
          role={feedback.type === "error" ? "alert" : "status"}
        >
          {feedback.type === "error" ? (
            <AlertTriangle size={18} />
          ) : (
            <CheckCircle2 size={18} />
          )}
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

      <div className="team-detail-grid">
        <section className="panel members-panel" aria-labelledby="members-heading">
          <div className="panel-header">
            <div>
              <h2 id="members-heading">
                Members{" "}
                <span className="panel-total">{memberCount}</span>
              </h2>
              <p>
                {isOwner
                  ? "Change roles or remove people as owner."
                  : role === "manager"
                    ? "You can add members and remove members."
                    : "The people who share this team."}
              </p>
            </div>
            {canManageTeam && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setAddOpen(true)}
              >
                <UserPlus size={16} />
                Add member
              </button>
            )}
          </div>

          <ul className="member-list">
            {members.map((member) => {
              const memberId = getUserId(member);
              return (
                <MemberRow
                  key={memberId}
                  member={member}
                  isCurrentUser={memberId === currentUserId}
                  canChangeRole={isOwner}
                  canRemove={canRemoveMember(member)}
                  busy={busyMemberId === memberId}
                  pendingRole={pendingRoles[memberId]}
                  onRoleChange={handleRoleChange}
                  onRemove={setMemberToRemove}
                />
              );
            })}
          </ul>
        </section>

        <aside className="team-detail-sidebar">
          <section className="panel" aria-labelledby="team-details-heading">
            <div className="panel-header">
              <div>
                <h2 id="team-details-heading">Team details</h2>
                <p>Ownership and access at a glance.</p>
              </div>
            </div>

            {team.owner && (
              <div className="team-owner-card">
                <Avatar user={team.owner} size="md" />
                <div className="team-owner-copy">
                  <p className="team-owner-name">{team.owner.name}</p>
                  <p className="team-owner-email">{team.owner.email}</p>
                </div>
                <RoleBadge role="owner" />
              </div>
            )}

            <dl className="team-meta-list">
              <div className="team-meta-row">
                <dt>Your access</dt>
                <dd>
                  <RoleBadge role={role} />
                </dd>
              </div>
              <div className="team-meta-row">
                <dt>Projects</dt>
                <dd>
                  <Link
                    to={`/projects?team=${team.id ?? team._id}`}
                    className="project-team-link"
                  >
                    {projectCount}
                  </Link>
                </dd>
              </div>
              <div className="team-meta-row">
                <dt>Created</dt>
                <dd>
                  {formatDate(team.createdAt, {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </dd>
              </div>
              <div className="team-meta-row">
                <dt>Team ID</dt>
                <dd className="team-meta-id">{team.id ?? team._id}</dd>
              </div>
            </dl>
          </section>

          {isOwner && (
            <section
              className="panel ownership-panel"
              aria-labelledby="ownership-heading"
            >
              <div className="ownership-head">
                <span className="ownership-icon" aria-hidden="true">
                  <Crown size={19} />
                </span>
                <div>
                  <h2 id="ownership-heading">Ownership</h2>
                  <p>
                    Transferring ownership makes you a manager. The new owner
                    can change roles and transfer ownership again.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => setTransferOpen(true)}
              >
                <ShieldCheck size={16} />
                Transfer ownership
              </button>
              {members.length <= 1 && (
                <p className="ownership-hint">
                  Add at least one member before transferring.
                </p>
              )}
            </section>
          )}

          {!canManageTeam && (
            <section className="panel ownership-panel" aria-labelledby="access-heading">
              <div className="ownership-head">
                <span className="ownership-icon" aria-hidden="true">
                  <ShieldCheck size={19} />
                </span>
                <div>
                  <h2 id="access-heading">Your access</h2>
                  <p>
                    As a member you can view this team. Team managers and the
                    owner handle membership from this page.
                  </p>
                </div>
              </div>
            </section>
          )}
        </aside>
      </div>

      {editOpen && (
        <TeamFormModal
          mode="edit"
          team={team}
          onClose={() => setEditOpen(false)}
          onSaved={(updatedTeam) => {
            applyTeamUpdate(updatedTeam);
            setEditOpen(false);
            showFeedback("success", "Team details updated.");
          }}
        />
      )}

      {addOpen && (
        <AddMemberModal
          team={team}
          onClose={() => setAddOpen(false)}
          onAdded={(updatedTeam) => {
            applyTeamUpdate(updatedTeam);
            setAddOpen(false);
            showFeedback("success", "Member added to the team.");
          }}
        />
      )}

      {memberToRemove && (
        <RemoveMemberDialog
          team={team}
          member={memberToRemove}
          onClose={() => setMemberToRemove(null)}
          onRemoved={(updatedTeam, name) => {
            applyTeamUpdate(updatedTeam);
            setMemberToRemove(null);
            showFeedback("success", `${name} was removed from the team.`);
          }}
        />
      )}

      {transferOpen && (
        <TransferOwnershipModal
          team={team}
          onClose={() => setTransferOpen(false)}
          onTransferred={(updatedTeam, name) => {
            applyTeamUpdate(updatedTeam);
            setTransferOpen(false);
            showFeedback(
              "success",
              `Ownership transferred to ${name}. You are now a manager.`,
            );
          }}
        />
      )}
    </div>
  );
}
