/**
 * Application-level error with an HTTP status code.
 * Only errors marked as operational have their message shown to clients.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, errors = undefined) {
    super(message);

    this.name = "AppError";
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

export default AppError;
