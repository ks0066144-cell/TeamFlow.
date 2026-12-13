import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
  timeout: 15_000,
  headers: {
    Accept: "application/json",
  },
});

/**
 * A 401 from a normal API call means the HTTP-only session is no longer valid.
 * The auth provider listens for this event and sends the user back to sign in.
 */
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url ?? "";

    if (
      status === 401 &&
      !url.includes("/auth/login") &&
      !url.includes("/auth/register")
    ) {
      window.dispatchEvent(new Event("teamflow:unauthorized"));
    }

    return Promise.reject(error);
  },
);

export default api;
