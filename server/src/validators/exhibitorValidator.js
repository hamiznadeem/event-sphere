import {
  internationalPhone,
  normalizeWebsite,
} from "../../../shared/companyContact.mjs";
import { body, checkExact, param, query } from "express-validator";
import {
  companyTextLimits,
  documentTypes,
  isBusinessPhone,
  isWebsite,
  productTextLimits,
  productTypes,
  staffTextLimits,
} from "../models/Exhibitor.js";

function text(field, min, max) {
  return body(field)
    .isString()
    .bail()
    .trim()
    .custom((value) => value.length >= min && value.length <= max)
    .withMessage(`${field} must contain ${min} to ${max} characters`);
}

function email(field) {
  return body(field)
    .isString()
    .bail()
    .trim()
    .isEmail()
    .bail()
    .isLength({ max: 254 })
    .customSanitizer((value) => value.toLowerCase());
}

function phone(field) {
  return body(field)
    .isString()
    .bail()
    .trim()
    .isLength({ max: 40 })
    .bail()
    .custom(isBusinessPhone)
    .withMessage("Enter a phone number with 7 to 15 digits");
}

function fields(limits) {
  return Object.entries(limits).map(([field, [min, max]]) =>
    text(field, min, max),
  );
}

function companyFields(partial = false) {
  const required = [
    ...fields(companyTextLimits),
    email("businessEmail"),
    phone("businessPhone")
      .bail()
      .customSanitizer((phoneNumber, { req }) =>
        internationalPhone(
          phoneNumber,
          typeof req.body.country === "string"
            ? req.body.country.trim()
            : req.exhibitor?.country,
        ),
      )
      .custom((value) => value.length <= 40 && isBusinessPhone(value))
      .withMessage("Use 7 to 15 digits including the country code"),
  ];
  if (partial) required.forEach((field) => field.optional());
  return [
    ...required,
    text("website", 1, 300)
      .bail()
      .customSanitizer(normalizeWebsite)
      .custom(isWebsite)
      .withMessage("Website must be an HTTP or HTTPS URL")
      .optional({ values: "null" }),
  ];
}

function productFields(partial = false) {
  const required = [
    text("name", ...productTextLimits.name),
    text("description", ...productTextLimits.description),
    body("type").isString().bail().isIn(productTypes),
  ];
  if (partial) required.forEach((field) => field.optional());
  return [
    ...required,
    text("category", ...productTextLimits.category).optional({
      values: "null",
    }),
  ];
}

function staffFields(partial = false) {
  const required = fields(staffTextLimits);
  if (partial) required.forEach((field) => field.optional());
  return [
    ...required,
    email("email").optional({ values: "null" }),
    phone("phone").optional({ values: "null" }),
  ];
}

const bodyOnly = { locations: ["body"] };
export const createCompanyValidator = checkExact(companyFields(), bodyOnly);
export const updateCompanyValidator = checkExact(companyFields(true), bodyOnly);
export const addProductValidator = checkExact(productFields(), bodyOnly);
export const updateProductValidator = checkExact(productFields(true), bodyOnly);
export const addStaffValidator = checkExact(staffFields(), bodyOnly);
export const updateStaffValidator = checkExact(staffFields(true), bodyOnly);
export const documentValidator = checkExact(
  [
    text("title", 2, 120),
    body("documentType").isString().bail().isIn(documentTypes),
  ],
  bodyOnly,
);

export const exhibitorId = param("exhibitorId")
  .isMongoId()
  .withMessage("Enter a valid exhibitor ID");
export const documentId = param("documentId")
  .isMongoId()
  .withMessage("Enter a valid document ID");
export const productId = param("productId")
  .isMongoId()
  .withMessage("Enter a valid product ID");
export const staffId = param("staffId")
  .isMongoId()
  .withMessage("Enter a valid staff ID");
export const directoryExpoId = param("expoId")
  .isMongoId()
  .withMessage("Enter a valid expo ID");

export function pageFields() {
  return [
    query("page")
      .optional()
      .isString()
      .bail()
      .isInt({ min: 1, max: Math.floor(Number.MAX_SAFE_INTEGER / 100) }),
    query("limit").optional().isString().bail().isInt({ min: 1, max: 100 }),
  ];
}

function listFilters() {
  return [
    ...pageFields(),
    query("search").optional().isString().bail().isLength({ max: 100 }),
    query("industry").optional().isString().bail().isLength({ max: 100 }),
  ];
}

export const exhibitorSorts = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  name: { companyName: 1, _id: 1 },
};
const queryOnly = { locations: ["query"] };
export const adminExhibitorsValidator = checkExact(
  [
    ...listFilters(),
    query("city").optional().isString().bail().isLength({ max: 100 }),
    query("sort")
      .optional()
      .isString()
      .bail()
      .isIn(Object.keys(exhibitorSorts)),
  ],
  queryOnly,
);
export const publicExhibitorsValidator = checkExact(listFilters(), queryOnly);

export function pickFields(data, allowed) {
  return Object.fromEntries(
    allowed
      .filter((field) => Object.hasOwn(data ?? {}, field))
      .map((field) => [field, data[field]]),
  );
}
