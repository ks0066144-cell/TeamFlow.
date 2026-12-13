import { formatStatus } from "../utils/format.js";

export default function Badge({ value, type = "status" }) {
  const label = formatStatus(value || "unknown");
  const className = String(value || "unknown").replaceAll("_", "-");

  return (
    <span className={`badge badge--${type} badge--${className}`}>
      <span className="badge-dot" aria-hidden="true" />
      {label}
    </span>
  );
}
