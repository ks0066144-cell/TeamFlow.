import { Navigate, Outlet, useLocation } from "react-router-dom";

import { AppError, AppLoading } from "../components/AppState.jsx";
import { useAuth } from "../context/auth-context.js";

export default function ProtectedRoute() {
  const { status, user, bootError, retrySession } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <AppLoading />;
  }

  if (status === "error") {
    return <AppError message={bootError} onRetry={retrySession} />;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
