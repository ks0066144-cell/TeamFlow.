import { getInitials } from "../utils/format.js";

const palettes = [
  ["#6366f1", "#4338ca"],
  ["#0ea5e9", "#0369a1"],
  ["#8b5cf6", "#6d28d9"],
  ["#14b8a6", "#0f766e"],
  ["#f59e0b", "#b45309"],
  ["#ec4899", "#be185d"],
  ["#22c55e", "#15803d"],
  ["#f97316", "#c2410c"],
];

const getPalette = (name = "") => {
  const hash = [...name].reduce(
    (total, character) => total + character.charCodeAt(0),
    0,
  );
  return palettes[hash % palettes.length];
};

export default function TeamMark({ name = "Team", size = "md" }) {
  const [start, end] = getPalette(name);

  return (
    <span
      className={`team-mark team-mark--${size}`}
      style={{ "--team-start": start, "--team-end": end }}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
