const day = 86_400_000;

export const getInitials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";

export const formatStatus = (status = "") =>
  status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

export const formatDate = (value, options = {}) => {
  if (!value) {
    return "No date";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...options,
  }).format(new Date(value));
};

export const formatFullDate = (value) =>
  formatDate(value, { weekday: "long", month: "long", day: "numeric" });

export const formatRelativeTime = (value) => {
  if (!value) {
    return "";
  }

  const difference = Date.now() - new Date(value).getTime();

  if (difference < 45_000) {
    return "Just now";
  }

  if (difference < 3_600_000) {
    return `${Math.max(1, Math.floor(difference / 60_000))}m ago`;
  }

  if (difference < day) {
    return `${Math.floor(difference / 3_600_000)}h ago`;
  }

  if (difference < 7 * day) {
    return `${Math.floor(difference / day)}d ago`;
  }

  return formatDate(value);
};

export const getDueLabel = (value) => {
  if (!value) {
    return "No due date";
  }

  const due = new Date(value);
  const today = new Date();
  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  ).getTime();
  const dueDay = new Date(
    due.getFullYear(),
    due.getMonth(),
    due.getDate(),
  ).getTime();
  const dayDifference = Math.round((dueDay - startOfToday) / day);

  if (dayDifference < 0) {
    const overdueDays = Math.abs(dayDifference);
    return overdueDays === 1
      ? "Overdue by 1 day"
      : `Overdue by ${overdueDays} days`;
  }

  if (dayDifference === 0) {
    return "Due today";
  }

  if (dayDifference === 1) {
    return "Due tomorrow";
  }

  return `Due ${formatDate(value)}`;
};

export const getDueTone = (value) => {
  if (!value) {
    return "muted";
  }

  const due = new Date(value);
  const today = new Date();
  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  ).getTime();
  const dueDay = new Date(
    due.getFullYear(),
    due.getMonth(),
    due.getDate(),
  ).getTime();

  if (dueDay < startOfToday) {
    return "danger";
  }

  if (dueDay === startOfToday) {
    return "warning";
  }

  return "muted";
};

export const getProgressPercent = (project = {}) => {
  if (typeof project.progress === "number" && Number.isFinite(project.progress)) {
    return Math.min(100, Math.max(0, Math.round(project.progress)));
  }

  const total = project.taskCount ?? 0;
  const completed = project.completedTaskCount ?? 0;

  if (!total) {
    return 0;
  }

  return Math.min(100, Math.max(0, Math.round((completed / total) * 100)));
};

/** Converts an ISO date/datetime to the `yyyy-mm-dd` value a date input needs. */
export const toDateInputValue = (value) => {
  if (!value) {
    return "";
  }

  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const pad = (part) => String(part).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** Keeps notification deep links internal; anything else falls back safely. */
export const getSafeInternalPath = (link) =>
  typeof link === "string" && link.startsWith("/") && !link.startsWith("//")
    ? link
    : "/notifications";

export const getGreeting = () => {
  const hour = new Date().getHours();

  if (hour < 12) {
    return "Good morning";
  }

  if (hour < 18) {
    return "Good afternoon";
  }

  return "Good evening";
};
