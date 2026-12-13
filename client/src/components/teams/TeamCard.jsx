import { ArrowUpRight, Crown, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";

import Avatar from "../Avatar.jsx";
import RoleBadge from "../RoleBadge.jsx";
import TeamMark from "../TeamMark.jsx";

const plural = (count, singular, pluralForm = `${singular}s`) =>
  `${count} ${count === 1 ? singular : pluralForm}`;

export default function TeamCard({ team }) {
  const members = team.members ?? [];
  const visibleMembers = members.slice(0, 4);
  const ownerName = team.owner?.name ?? "Team owner";

  return (
    <Link to={`/teams/${team.id ?? team._id}`} className="team-card">
      <div className="team-card-top">
        <TeamMark name={team.name} />
        <RoleBadge role={team.currentUserRole} />
      </div>

      <div className="team-card-copy">
        <h2>{team.name}</h2>
        <p>
          {team.description || "No description yet. Add one to help your team."}
        </p>
      </div>

      <div className="team-card-meta">
        <span>
          <UsersRound size={15} />
          {plural(team.memberCount ?? members.length, "member")}
        </span>
        <span className="team-card-owner">
          <Crown size={14} />
          {team.currentUserRole === "owner"
            ? "Owned by you"
            : `Owned by ${ownerName}`}
        </span>
      </div>

      <div className="team-card-footer">
        <div className="avatar-stack" aria-label={`${members.length} members`}>
          {visibleMembers.map((member) => (
            <Avatar
              key={member.user?.id ?? member.user?._id ?? member.user}
              user={member.user}
              size="xs"
              ariaHidden
            />
          ))}
          {members.length > visibleMembers.length && (
            <span className="avatar-stack-more">
              +{members.length - visibleMembers.length}
            </span>
          )}
        </div>
        <span className="team-card-open">
          View team
          <ArrowUpRight size={15} />
        </span>
      </div>
    </Link>
  );
}
