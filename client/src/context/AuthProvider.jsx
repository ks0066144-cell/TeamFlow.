import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from "../api/auth.js";
import { getApiError } from "../utils/errors.js";
import { AuthContext } from "./auth-context.js";

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState("loading");
  const [bootError, setBootError] = useState("");

  const loadSession = useCallback(async () => {
    setStatus("loading");
    setBootError("");

    try {
      const currentUser = await getCurrentUser();
      setUser(currentUser);
      setStatus("authenticated");
    } catch (error) {
      if (error.response?.status === 401) {
        setUser(null);
        setStatus("anonymous");
        return;
      }

      setBootError(getApiError(error).message);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadInitialSession = async () => {
      try {
        const currentUser = await getCurrentUser();

        if (!cancelled) {
          setUser(currentUser);
          setStatus("authenticated");
        }
      } catch (error) {
        if (cancelled) {
          return;
        }

        if (error.response?.status === 401) {
          setUser(null);
          setStatus("anonymous");
          return;
        }

        setBootError(getApiError(error).message);
        setStatus("error");
      }
    };

    loadInitialSession();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setStatus("anonymous");
      setBootError("");
    };

    window.addEventListener("teamflow:unauthorized", handleUnauthorized);

    return () => {
      window.removeEventListener("teamflow:unauthorized", handleUnauthorized);
    };
  }, []);

  const login = async (credentials) => {
    const currentUser = await loginUser(credentials);
    setUser(currentUser);
    setStatus("authenticated");
    setBootError("");
    return currentUser;
  };

  const register = async (details) => {
    const currentUser = await registerUser(details);
    setUser(currentUser);
    setStatus("authenticated");
    setBootError("");
    return currentUser;
  };

  const logout = async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
      setStatus("anonymous");
      setBootError("");
    }
  };

  const updateUser = (nextUser) => {
    setUser(nextUser);
  };

  const value = useMemo(
    () => ({
      user,
      status,
      bootError,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      updateUser,
      retrySession: loadSession,
    }),
    [bootError, status, user, loadSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
