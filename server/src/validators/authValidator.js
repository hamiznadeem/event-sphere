import bcrypt from "bcryptjs";
import { body, checkExact } from "express-validator";
import { publicRoles } from "../constants/roles.js";

export function nameField() {
  return body("name")
    .isString()
    .withMessage("Name is required")
    .bail()
    .trim()
    .isLength({ min: 2 })
    .withMessage("Name must contain at least 2 characters")
    .bail()
    .custom((name) => name.length <= 100)
    .withMessage("Name must be 100 characters or fewer");
}

export function emailField() {
  return body("email")
    .isString()
    .withMessage("Please enter a valid email address")
    .bail()
    .trim()
    .isEmail()
    .withMessage("Please enter a valid email address")
    .bail()
    .isLength({ max: 254 })
    .withMessage("Email must be 254 characters or fewer")
    .customSanitizer((email) => email.toLowerCase());
}

export function passwordField(field) {
  return body(field)
    .isString()
    .withMessage("Password is required")
    .bail()
    .isLength({ min: 8 })
    .withMessage("Password must contain at least 8 characters")
    .bail()
    .custom((password) => !bcrypt.truncates(password))
    .withMessage("Password must be at most 72 UTF-8 bytes");
}

export const registerValidator = checkExact(
  [
    nameField(),
    emailField(),
    passwordField("password"),
    body("role")
      .isString()
      .bail()
      .isIn(publicRoles)
      .withMessage("Choose exhibitor or attendee"),
  ],
  { locations: ["body"] },
);

export const loginValidator = checkExact(
  [emailField(), passwordField("password")],
  { locations: ["body"] },
);

export const forgotPasswordValidator = checkExact([emailField()], {
  locations: ["body"],
});

export const resetPasswordValidator = checkExact(
  [
    body("token")
      .isString()
      .bail()
      .matches(/^[a-f0-9]{64}$/)
      .withMessage("Enter a valid password reset token"),
    passwordField("password"),
  ],
  { locations: ["body"] },
);

export const changePasswordValidator = checkExact(
  [passwordField("currentPassword"), passwordField("newPassword")],
  { locations: ["body"] },
);
