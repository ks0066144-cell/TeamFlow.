import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  CalendarDays,
  CircleUserRound,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import Avatar from "./Avatar.jsx";
import Logo from "./Logo.jsx";
import Spinner from "./Spinner.jsx";
import {
  NOTIFICATIONS_CHANGED_EVENT,
  getUnreadCount,
} from "../api/notifications.js";
import { useAuth } from "../context/auth-context.js";
import { formatFullDate } from "../utils/format.js";

const navigation = [
  {
    to: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    end: true,
  },
  {
    to: "/teams",
    label: "Teams",
    icon: UsersRound,
    end: false,
  },
  {
    to: "/projects",
    label: "Projects",
    icon: FolderKanban,
    end: false,
  },
  {
    to: "/tasks",
    label: "Tasks",
    icon: ListTodo,
    end: false,
  },
  {
    to: "/profile",
    label: "Profile",
    icon: CircleUserRound,
    end: true,
  },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnreadCount = useCallback(async () => {
    try {
      setUnreadCount(await getUnreadCount());
    } catch {
      // The badge is best-effort; a 401 is handled by the auth interceptor.
    }
  }, []);

  // Keep the bell badge fresh across navigation, tab focus, page updates,
  // and (lightly) on an interval while the shell stays mounted.
  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      refreshUnreadCount();
    }, 0);

    const handleFocus = () => refreshUnreadCount();
    const handleChanged = (event) => {
      const count = event.detail?.unreadCount;
      if (typeof count === "number") {
        setUnreadCount(count);
      } else {
        refreshUnreadCount();
      }
    };

    window.addEventListener("focus", handleFocus);
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, handleChanged);
    const interval = window.setInterval(refreshUnreadCount, 60_000);

    return () => {
      window.clearTimeout(initialTimer);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, handleChanged);
      window.clearInterval(interval);
    };
  }, [location.pathname, refreshUnreadCount]);

  const pageTitle = location.pathname.startsWith("/profile")
    ? "Profile"
    : location.pathname.startsWith("/notifications")
    ? "Notifications"
    : location.pathname.startsWith("/tasks/")
    ? "Task details"
    : location.pathname.startsWith("/tasks")
      ? "Tasks"
      : location.pathname.startsWith("/projects/")
    ? "Project details"
    : location.pathname.startsWith("/projects")
      ? "Projects"
      : location.pathname.startsWith("/teams/")
        ? "Team details"
        : location.pathname.startsWith("/teams")
          ? "Teams"
          : location.pathname.startsWith("/dashboard")
            ? "Dashboard"
            : "Workspace";

  useEffect(() => {
    if (!menuOpen) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    const handleResize = () => {
      if (window.innerWidth > 960) {
        setMenuOpen(false);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    setLoggingOut(true);

    try {
      await logout();
    } catch {
      // Local auth state is cleared even if the API call fails.
    } finally {
      setLoggingOut(false);
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className="app-shell">
      <button
        type="button"
        className={`sidebar-backdrop ${menuOpen ? "is-visible" : ""}`}
        aria-label="Close navigation"
        tabIndex={menuOpen ? 0 : -1}
        onClick={() => setMenuOpen(false)}
      />

      <aside className={`sidebar ${menuOpen ? "is-open" : ""}`}>
        <div className="sidebar-head">
          <Logo theme="dark" />
          <button
            type="button"
            className="icon-button sidebar-close"
            onClick={() => setMenuOpen(false)}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <p className="sidebar-label">Workspace</p>
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `nav-link ${isActive ? "is-active" : ""}`
              }
              onClick={() => setMenuOpen(false)}
            >
              <Icon size={19} strokeWidth={2} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-tip">
          <span className="sidebar-tip-icon" aria-hidden="true">
            <Sparkles size={17} />
          </span>
          <div>
            <strong>Built for momentum</strong>
            <p>Your tasks, projects, and team updates stay in one place.</p>
          </div>
        </div>

        <div className="sidebar-account">
          <Avatar user={user} size="sm" />
          <div className="sidebar-account-copy">
            <strong>{user?.name}</strong>
            <span>{user?.email}</span>
          </div>
          <button
            type="button"
            className="icon-button icon-button--dark"
            onClick={handleLogout}
            disabled={loggingOut}
            aria-label="Sign out"
            title="Sign out"
          >
            {loggingOut ? <Spinner size={17} /> : <LogOut size={18} />}
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-button menu-button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation"
              aria-expanded={menuOpen}
            >
              <Menu size={21} />
            </button>
            <div className="topbar-heading">
              <span>TeamFlow</span>
              <strong>{pageTitle}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <Link
              to="/notifications"
              className="icon-button topbar-bell"
              aria-label={
                unreadCount > 0
                  ? `Notifications, ${unreadCount} unread`
                  : "Notifications"
              }
              title="Notifications"
            >
              <Bell size={20} />
              {unreadCount > 0 && (
                <span className="notification-badge" aria-hidden="true">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>
            <span className="topbar-date">
              <CalendarDays size={15} />
              {formatFullDate(new Date())}
            </span>
            <Link to="/profile" aria-label="Your profile" title="Profile">
              <Avatar user={user} size="sm" className="topbar-avatar" />
            </Link>
          </div>
        </header>

        <main className="page-container">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
