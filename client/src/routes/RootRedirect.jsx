import { Navigate } from "react-router-dom";

import { AppError, AppLoading } from "../components/AppState.jsx";
import { useAuth } from "../context/auth-context.js";

export default function RootRedirect() {
  const { status, user, bootError, retrySession } = useAuth();

  if (status === "loading") {
    return <AppLoading />;
  }

  if (status === "error") {
    return <AppError message={bootError} onRetry={retrySession} />;
  }

  return <Navigate to={user ? "/dashboard" : "/login"} replace />;
}
