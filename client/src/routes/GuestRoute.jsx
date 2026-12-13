import { Navigate, Outlet } from "react-router-dom";

import { AppError, AppLoading } from "../components/AppState.jsx";
import { useAuth } from "../context/auth-context.js";

export default function GuestRoute() {
  const { status, user, bootError, retrySession } = useAuth();

  if (status === "loading") {
    return <AppLoading label="Checking your session" />;
  }

  if (status === "error") {
    return <AppError message={bootError} onRetry={retrySession} />;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
