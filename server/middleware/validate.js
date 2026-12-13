import { validationResult } from "express-validator";

import AppError from "../utils/AppError.js";

/**
 * Converts express-validator results into the same JSON error shape used by
 * all other API failures: { success, message, errors: [{ field, message }] }.
 */
const validate = (req, _res, next) => {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  const errors = result.array().map((error) => ({
    field: error.path,
    message: error.msg,
  }));

  return next(new AppError("Validation failed", 422, errors));
};

export default validate;
