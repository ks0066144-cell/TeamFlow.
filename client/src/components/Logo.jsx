import { Layers3 } from "lucide-react";

export default function Logo({ compact = false, theme = "dark" }) {
  return (
    <span className={`brand brand--${theme}`}>
      <span className="brand-mark" aria-hidden="true">
        <Layers3 size={19} strokeWidth={2.3} />
      </span>
      {!compact && <span className="brand-name">TeamFlow</span>}
    </span>
  );
}
