import { validationResult } from "express-validator";

export function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array({ onlyFirstError: true }).flatMap((error) =>
    error.type === "unknown_fields"
      ? error.fields.map(({ path }) => ({
          field: path,
          message: "Unexpected field",
        }))
      : [{ field: error.path, message: error.msg }],
  );

  return res
    .status(400)
    .json({ success: false, message: "Validation failed", errors });
}
