import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  FolderKanban,
  ListTodo,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import { Link } from "react-router-dom";

import ActivityFeed from "../components/dashboard/ActivityFeed.jsx";
import DashboardSkeleton from "../components/dashboard/DashboardSkeleton.jsx";
import ProjectProgress from "../components/dashboard/ProjectProgress.jsx";
import StatCard from "../components/dashboard/StatCard.jsx";
import TaskOverview from "../components/dashboard/TaskOverview.jsx";
import UpcomingTasks from "../components/dashboard/UpcomingTasks.jsx";
import Spinner from "../components/Spinner.jsx";
import { getDashboard } from "../api/dashboard.js";
import { useAuth } from "../context/auth-context.js";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { getApiError } from "../utils/errors.js";
import {
  formatRelativeTime,
  getGreeting,
} from "../utils/format.js";

const plural = (count, singular, pluralForm = `${singular}s`) =>
  `${count} ${count === 1 ? singular : pluralForm}`;

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  useDocumentTitle("Dashboard");

  const loadDashboard = useCallback(async ({ refresh = false } = {}) => {
    if (refresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const dashboard = await getDashboard();
      setData(dashboard);
    } catch (requestError) {
      const apiError = getApiError(
        requestError,
        "We couldn’t load your dashboard.",
      );

      if (apiError.status !== 401) {
        setError(apiError.message);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadInitialDashboard = async () => {
      try {
        const dashboard = await getDashboard();

        if (!cancelled) {
          setData(dashboard);
          setError("");
        }
      } catch (requestError) {
        if (!cancelled) {
          const apiError = getApiError(
            requestError,
            "We couldn’t load your dashboard.",
          );

          if (apiError.status !== 401) {
            setError(apiError.message);
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadInitialDashboard();

    return () => {
      cancelled = true;
    };
  }, []);

  const firstName = user?.name?.trim().split(/\s+/)[0] || "there";

  if (loading && !data) {
    return <DashboardSkeleton />;
  }

  if (error && !data) {
    return (
      <div className="dashboard-page">
        <header className="page-heading">
          <div>
            <span className="page-eyebrow">Workspace overview</span>
            <h1>
              {getGreeting()}, {firstName}
            </h1>
            <p>Your workspace is ready whenever you are.</p>
          </div>
        </header>
        <section className="panel dashboard-error">
          <span className="dashboard-error-icon" aria-hidden="true">
            <WifiOff size={25} />
          </span>
          <div>
            <h2>We couldn’t load your dashboard</h2>
            <p>{error}</p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => loadDashboard()}
          >
            <RefreshCw size={17} />
            Try again
          </button>
        </section>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const { stats } = data;
  const totalTasks = stats.tasks;

  return (
    <div className="dashboard-page">
      <header className="page-heading">
        <div>
          <span className="page-eyebrow">Workspace overview</span>
          <h1>
            {getGreeting()}, {firstName}
          </h1>
          <p>Here’s what’s moving across your teams today.</p>
        </div>
        <div className="page-actions">
          {stats.unreadNotifications > 0 && (
            <Link to="/notifications" className="page-pill">
              <Bell size={15} />
              {plural(stats.unreadNotifications, "unread update")}
            </Link>
          )}
          <span className="page-synced">
            <span className="sync-dot" aria-hidden="true" />
            Synced {formatRelativeTime(data.generatedAt).toLowerCase()}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => loadDashboard({ refresh: true })}
            disabled={refreshing}
          >
            {refreshing ? (
              <Spinner size={17} />
            ) : (
              <RefreshCw size={17} />
            )}
            Refresh
          </button>
        </div>
      </header>

      {error && (
        <div className="alert alert--error dashboard-alert" role="alert">
          <AlertTriangle size={18} />
          <span>{error}</span>
          <button
            type="button"
            className="alert-action"
            onClick={() => loadDashboard({ refresh: true })}
          >
            Retry
          </button>
        </div>
      )}

      <div className="stats-grid">
        <StatCard
          label="My open tasks"
          value={stats.myOpenTasks}
          detail={`${plural(stats.assignedToMe, "task")} assigned to you`}
          icon={ListTodo}
          tone="primary"
        />
        <StatCard
          label="Due soon"
          value={stats.myDueSoonTasks}
          detail="Over the next seven days"
          icon={CalendarClock}
          tone="info"
        />
        <StatCard
          label="Overdue"
          value={stats.myOverdueTasks}
          detail={`${plural(stats.overdueTasks, "task")} overdue across your teams`}
          icon={AlertTriangle}
          tone="danger"
        />
        <StatCard
          label="Active projects"
          value={stats.activeProjects}
          detail={`${plural(stats.projects, "project")} across ${plural(stats.teams, "team")}`}
          icon={FolderKanban}
          tone="success"
        />
      </div>

      <div className="dashboard-grid dashboard-grid--main">
        <TaskOverview
          statusBreakdown={data.taskStatusBreakdown}
          priorityBreakdown={data.taskPriorityBreakdown}
          total={totalTasks}
        />
        <UpcomingTasks tasks={data.upcomingTasks} />
      </div>

      <div className="dashboard-grid dashboard-grid--bottom">
        <ProjectProgress
          projects={data.projectProgress}
          referenceTime={data.generatedAt}
        />
        <ActivityFeed activities={data.recentActivity} />
      </div>
    </div>
  );
}
