import { body, checkExact, param, query } from "express-validator";

export const floorPlanFields = [
  "name",
  "description",
  "hallName",
  "floorNumber",
  "width",
  "height",
];
export const layoutId = (name) =>
  param(name).isMongoId().withMessage("Enter a valid ID");
export const queryId = (name) =>
  query(name).optional().isString().bail().isMongoId();
export const queryChoice = (name, choices) =>
  query(name).optional().isString().bail().isIn(choices);

export function textField(name, min, max, optional = false) {
  const field = body(name);
  const message = name + " must contain " + min + " to " + max + " characters";
  if (optional) field.optional();
  return field
    .isString()
    .bail()
    .trim()
    .isLength({ min })
    .withMessage(message)
    .bail()
    .custom((value) => value.length <= max)
    .withMessage(message);
}

export function listLayoutValidator(
  filters = [],
  sorts = ["newest", "oldest"],
) {
  return checkExact(
    [
      ...filters,
      query("page")
        .optional()
        .isString()
        .bail()
        .isInt({ min: 1, max: Math.floor(Number.MAX_SAFE_INTEGER / 100) }),
      query("limit").optional().isString().bail().isInt({ min: 1, max: 100 }),
      query("search").optional().isString().bail().isLength({ max: 100 }),
      queryChoice("sort", sorts),
    ],
    { locations: ["query"] },
  );
}

function floorPlanBody(update) {
  const dimension = (name) => {
    const field = body(name);
    if (update) field.optional();
    return field
      .custom(
        (value) => Number.isInteger(value) && value >= 1 && value <= 10000,
      )
      .withMessage(name + " must be a whole number between 1 and 10000");
  };
  return [
    textField("name", 2, 80, update),
    textField("description", 0, 2000, true),
    textField("hallName", 2, 80, update),
    body("floorNumber")
      .optional()
      .custom(
        (value) => Number.isInteger(value) && value >= -100 && value <= 100,
      )
      .withMessage("Floor number must be a whole number between -100 and 100"),
    dimension("width"),
    dimension("height"),
  ];
}

export const createFloorPlanValidator = checkExact(
  [body("expoId").isString().bail().isMongoId(), ...floorPlanBody(false)],
  { locations: ["body"] },
);

export const updateFloorPlanValidator = checkExact(floorPlanBody(true), {
  locations: ["body"],
});
export const floorPlanListValidator = listLayoutValidator([
  queryId("expoId"),
  queryChoice("isPublished", ["true", "false"]),
]);
