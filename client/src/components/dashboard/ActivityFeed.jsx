import { Activity } from "lucide-react";

import Avatar from "../Avatar.jsx";
import EmptyState from "../EmptyState.jsx";
import { formatRelativeTime } from "../../utils/format.js";

export default function ActivityFeed({ activities = [] }) {
  return (
    <section className="panel activity-panel">
      <div className="panel-header">
        <div>
          <h2>Recent activity</h2>
          <p>Latest updates from your teams</p>
        </div>
      </div>

      {activities.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="Nothing new yet"
          description="Team activity appears here as work gets done."
          compact
        />
      ) : (
        <ul className="activity-list">
          {activities.map((item) => (
            <li className="activity-row" key={item.id ?? item._id}>
              <Avatar user={item.actor} size="sm" />
              <div className="activity-copy">
                <p>{item.message}</p>
                <div className="activity-meta">
                  {item.team?.name && <span>{item.team.name}</span>}
                  <span>{formatRelativeTime(item.createdAt)}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
