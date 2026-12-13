import { Crown, ShieldCheck, UserRound } from "lucide-react";

const roleConfig = {
  owner: { label: "Owner", icon: Crown },
  manager: { label: "Manager", icon: ShieldCheck },
  member: { label: "Member", icon: UserRound },
};

export default function RoleBadge({ role }) {
  const { label, icon: Icon } = roleConfig[role] ?? roleConfig.member;

  return (
    <span className={`role-badge role-badge--${role ?? "member"}`}>
      <Icon size={12} strokeWidth={2.3} />
      {label}
    </span>
  );
}
