/**
 * Converts Axios failures into a consistent shape for forms and page states.
 * Backend validation errors arrive as { field, message } entries.
 */
export const getApiError = (
  error,
  fallback = "Something went wrong. Please try again.",
) => {
  const response = error?.response;
  const data = response?.data;
  const fieldErrors = {};

  if (Array.isArray(data?.errors)) {
    for (const detail of data.errors) {
      if (detail?.field) {
        fieldErrors[detail.field] = detail.message;
      }
    }
  }

  let message = data?.message;

  if (!message) {
    if (response) {
      message = fallback;
    } else if (error?.code === "ECONNABORTED") {
      message = "The request timed out. Please try again.";
    } else {
      message =
        "Unable to reach the TeamFlow API. Make sure the server is running.";
    }
  }

  return {
    message,
    fieldErrors,
    status: response?.status ?? null,
  };
};
