import { getInitials } from "../utils/format.js";

export default function Avatar({
  user,
  size = "md",
  className = "",
  ariaHidden = false,
}) {
  const name = user?.name ?? "Unknown user";
  const color = user?.avatarColor || "#4f46e5";

  return (
    <span
      className={`avatar avatar--${size} ${className}`.trim()}
      style={{ "--avatar-color": color }}
      title={name}
      aria-hidden={ariaHidden || undefined}
    >
      {getInitials(name)}
    </span>
  );
}
