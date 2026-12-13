import { AlertCircle, RefreshCw, WifiOff } from "lucide-react";

import Logo from "./Logo.jsx";
import Spinner from "./Spinner.jsx";

export function AppLoading({ label = "Preparing your workspace" }) {
  return (
    <div className="app-state">
      <Logo theme="light" />
      <div className="app-state-card">
        <Spinner size={26} />
        <div>
          <h1>Loading TeamFlow</h1>
          <p>{label}</p>
        </div>
      </div>
    </div>
  );
}

export function AppError({ message, onRetry }) {
  return (
    <div className="app-state">
      <Logo theme="light" />
      <div className="app-state-card app-state-card--error">
        <span className="app-state-icon" aria-hidden="true">
          <WifiOff size={26} />
        </span>
        <div>
          <h1>We couldn’t load your session</h1>
          <p>{message}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          <RefreshCw size={17} />
          Try again
        </button>
        <p className="app-state-hint">
          <AlertCircle size={15} />
          Check that the TeamFlow API is running.
        </p>
      </div>
    </div>
  );
}
