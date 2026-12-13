import { body } from "express-validator";

import {
  hasRequiredPasswordCharacters,
  isPasswordByteLengthValid,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "../utils/password.js";

const strongPassword = (field, label = "Password") =>
  body(field)
    .isString()
    .withMessage(`${label} must be text`)
    .bail()
    .isLength({ min: PASSWORD_MIN_LENGTH, max: PASSWORD_MAX_LENGTH })
    .withMessage(
      `${label} must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters`,
    )
    .bail()
    .custom((value) => {
      if (!isPasswordByteLengthValid(value)) {
        throw new Error(`${label} is too long`);
      }

      return true;
    })
    .custom((value) => {
      if (!hasRequiredPasswordCharacters(value)) {
        throw new Error(
          `${label} must contain at least one letter and one number`,
        );
      }

      return true;
    });

export const registerValidators = [
  body("name")
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage("Name must be between 2 and 80 characters"),
  body("email")
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage("Please provide a valid email address")
    .isLength({ max: 254 })
    .withMessage("Email cannot exceed 254 characters"),
  strongPassword("password"),
];

export const loginValidators = [
  body("email")
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage("Please provide a valid email address"),
  body("password")
    .isString()
    .withMessage("Password must be text")
    .bail()
    .notEmpty()
    .withMessage("Password is required")
    .custom((value) => {
      if (!isPasswordByteLengthValid(value)) {
        throw new Error("Invalid email or password");
      }

      return true;
    }),
];

export { strongPassword };
