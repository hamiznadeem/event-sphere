import { body, checkExact } from "express-validator";
import { boothStatus, boothTypes } from "../constants/boothStatus.js";
import {
  listLayoutValidator,
  queryChoice,
  queryId,
  textField,
} from "./floorPlanValidator.js";

export const boothFields = [
  "boothNumber",
  "name",
  "description",
  "type",
  "size",
  "position",
  "facilities",
];

function boothBody(update) {
  const optionalField = (name) => (update ? body(name).optional() : body(name));
  return [
    textField("boothNumber", 1, 40, update)
      .bail()
      .matches(/^[A-Z0-9][A-Z0-9 _-]*$/i),
    textField("name", 0, 120, true),
    textField("description", 0, 2000, true),
    optionalField("type").isString().bail().isIn(boothTypes),
    optionalField("size")
      .isObject({ strict: true })
      .bail()
      .custom(
        (size) =>
          Object.keys(size).every((key) =>
            ["width", "length", "unit"].includes(key),
          ) &&
          [size.width, size.length].every(
            (value) => Number.isFinite(value) && value >= 0.01 && value <= 1000,
          ) &&
          (size.unit === undefined || size.unit === "meter"),
      )
      .withMessage("Size requires positive width and length in meters"),
    optionalField("position")
      .isObject({ strict: true })
      .bail()
      .custom(
        (position) =>
          Object.keys(position).length === 4 &&
          [position.x, position.y, position.width, position.height].every(
            (value) => Number.isInteger(value) && value >= 0 && value <= 10000,
          ) &&
          position.width > 0 &&
          position.height > 0,
      )
      .withMessage(
        "Position requires x, y, width and height as valid layout coordinates",
      ),
    body("facilities")
      .optional()
      .isArray({ max: 20 })
      .bail()
      .custom((items) =>
        items.every(
          (value) =>
            typeof value === "string" &&
            value.trim().length >= 1 &&
            value.trim().length <= 80,
        ),
      )
      .withMessage("Facilities must be a list of up to 20 short strings"),
  ];
}

export const createBoothValidator = checkExact(
  [body("floorPlanId").isString().bail().isMongoId(), ...boothBody(false)],
  { locations: ["body"] },
);
export const updateBoothValidator = checkExact(boothBody(true), {
  locations: ["body"],
});

const boothFilters = [queryId("floorPlanId"), queryChoice("type", boothTypes)];
export const adminBoothListValidator = listLayoutValidator([
  ...boothFilters,
  queryId("expoId"),
  queryChoice("status", Object.values(boothStatus)),
]);
export const availableBoothListValidator = listLayoutValidator(boothFilters);
