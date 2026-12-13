import {
  CheckCircle2,
  MessagesSquare,
  Sparkles,
  Target,
} from "lucide-react";

import Logo from "./Logo.jsx";

const benefits = [
  {
    icon: Target,
    title: "See the whole picture",
    description: "Priorities, progress, and deadlines in one calm view.",
  },
  {
    icon: MessagesSquare,
    title: "Keep context together",
    description: "Task notes, comments, and team updates stay connected.",
  },
  {
    icon: CheckCircle2,
    title: "Move work forward",
    description: "A focused workflow from first idea to completed task.",
  },
];

export default function AuthLayout({ children }) {
  return (
    <div className="auth-shell">
      <section className="auth-visual" aria-label="About TeamFlow">
        <div className="auth-glow auth-glow--one" />
        <div className="auth-glow auth-glow--two" />
        <div className="auth-visual-top">
          <Logo theme="dark" />
          <span className="auth-visual-badge">
            <Sparkles size={14} />
            Team work, simplified
          </span>
        </div>

        <div className="auth-visual-content">
          <h1>Move work forward, together.</h1>
          <p>
            TeamFlow gives your team one focused place to plan projects,
            assign tasks, and celebrate progress.
          </p>

          <ul className="auth-benefits">
            {benefits.map(({ icon: Icon, title, description }) => (
              <li key={title}>
                <span className="auth-benefit-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <div>
                  <strong>{title}</strong>
                  <span>{description}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="auth-visual-footer">
          Thoughtfully built for teams that care about the work.
        </p>
      </section>

      <section className="auth-panel">
        <div className="auth-card">{children}</div>
      </section>
    </div>
  );
}
