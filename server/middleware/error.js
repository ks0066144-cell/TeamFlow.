/**
 * Converts unknown errors into a consistent JSON response.
 * Internal details are logged but never sent to clients for 5xx errors.
 */
const errorHandler = (err, req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";
  let details = err.errors;

  // Invalid MongoDB ObjectId (e.g. /tasks/not-an-id)
  if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid resource identifier";
  }

  // Mongoose schema validation failure
  if (err.name === "ValidationError") {
    statusCode = 422;
    message = "Validation failed";
    details = Object.values(err.errors).map((error) => ({
      field: error.path,
      message: error.message,
    }));
  }

  // Duplicate unique field
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    message = field
      ? `A record with that ${field} already exists`
      : "A record with those details already exists";
  }

  // Malformed JSON body
  if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Invalid JSON in request body";
  }

  // Invalid or expired JWT
  if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid authentication token";
  }

  if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Authentication token has expired";
  }

  // Payload too large
  if (err.type === "entity.too.large") {
    statusCode = 413;
    message = "Request body is too large";
  }

  if (statusCode >= 500) {
    console.error(err);
    message = "Something went wrong. Please try again later.";
  }

  const response = {
    success: false,
    message,
  };

  if (details) {
    response.errors = details;
  }

  res.status(statusCode).json(response);
};

export default errorHandler;
