import { body, checkExact, param, query } from "express-validator";
import { roles } from "../constants/roles.js";
import { emailField, nameField, passwordField } from "./authValidator.js";

function phoneField(allowClear = false) {
  return body("phone")
    .optional()
    .if((value) => !allowClear || value !== "")
    .isString()
    .bail()
    .trim()
    .isLength({ min: 7, max: 40 })
    .withMessage("Phone must contain 7 to 40 characters")
    .bail()
    .matches(/^\+?[0-9][0-9 ()-]*[0-9]$/)
    .withMessage("Enter a phone number with digits and optional formatting")
    .bail()
    .custom((phone) => /^\d{7,15}$/.test(phone.replace(/\D/g, "")))
    .withMessage("Enter a phone number with 7 to 15 digits");
}

export const createAdminValidator = checkExact(
  [nameField(), emailField(), phoneField(), passwordField("password")],
  { locations: ["body"] },
);
export const editAdminValidator = checkExact(
  [nameField().optional(), phoneField(true)],
  { locations: ["body"] },
);
export const profileValidator = checkExact(
  [nameField().optional(), phoneField()],
  { locations: ["body"] },
);

export const userIdValidator = param("id")
  .isMongoId()
  .withMessage("Enter a valid user ID");

export const listUsersValidator = checkExact(
  [
    query("page")
      .optional()
      .isString()
      .bail()
      .isInt({ min: 1, max: Math.floor(Number.MAX_SAFE_INTEGER / 100) }),
    query("limit").optional().isString().bail().isInt({ min: 1, max: 100 }),
    query("search").optional().isString().bail().isLength({ max: 100 }),
    query("role").optional().isString().bail().isIn(Object.values(roles)),
    query("isActive").optional().isString().bail().isIn(["true", "false"]),
    query("sort").optional().isString().bail().isIn(["newest", "oldest"]),
  ],
  { locations: ["query"] },
);

export const statusValidator = checkExact(
  [
    body("isActive")
      .custom((value) => typeof value === "boolean")
      .withMessage("isActive must be a JSON boolean"),
  ],
  { locations: ["body"] },
);
