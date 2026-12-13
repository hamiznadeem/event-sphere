import { body, checkExact, query } from "express-validator";
import { isBusinessPhone, isWebsite } from "../models/Exhibitor.js";
import {
  isLinkedinProfile,
  maxExpertise,
  speakerContactFields,
  speakerTextLimits,
} from "../models/Speaker.js";
import { listLayoutValidator, queryChoice } from "./floorPlanValidator.js";

export const speakerFields = [
  ...Object.keys(speakerTextLimits),
  ...speakerContactFields,
  "expertise",
];
export const speakerSorts = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  nameAsc: { name: 1, _id: 1 },
  nameDesc: { name: -1, _id: -1 },
};

function speakerBody(partial) {
  const fields = Object.entries(speakerTextLimits).map(([name, [min, max]]) => {
    const field = body(name);
    if (name === "organization") field.optional({ values: "null" });
    else if (partial) field.optional();
    return field
      .isString()
      .bail()
      .trim()
      .custom((value) => value.length >= min && value.length <= max)
      .withMessage(
        name + " must contain " + min + " to " + max + " characters",
      );
  });
  const optionalText = (name, max) =>
    body(name)
      .optional({ values: "null" })
      .isString()
      .bail()
      .trim()
      .custom((value) => value.length <= max)
      .bail();

  return [
    ...fields,
    body("expertise")
      .optional()
      .isArray({ max: maxExpertise })
      .bail()
      .custom((items) =>
        items.every(
          (item) =>
            typeof item === "string" &&
            item.trim().length > 0 &&
            item.trim().length <= 80,
        ),
      )
      .withMessage("Expertise must contain up to 20 nonempty text entries"),
    optionalText("email", 254)
      .isEmail()
      .withMessage("Enter a valid email address"),
    optionalText("phone", 40)
      .custom(isBusinessPhone)
      .withMessage("Enter a valid phone number"),
    optionalText("website", 300)
      .custom(isWebsite)
      .withMessage("Enter an HTTP or HTTPS website"),
    optionalText("linkedin", 300)
      .custom(isLinkedinProfile)
      .withMessage("Enter a LinkedIn profile URL"),
  ];
}

export const createSpeakerValidator = checkExact(speakerBody(false), {
  locations: ["body"],
});
export const updateSpeakerValidator = checkExact(speakerBody(true), {
  locations: ["body"],
});

const expertiseFilter = () =>
  query("expertise").optional().isString().bail().isLength({ min: 1, max: 80 });
export const publicSpeakerListValidator = listLayoutValidator(
  [expertiseFilter()],
  Object.keys(speakerSorts),
);
export const speakerListValidator = listLayoutValidator(
  [expertiseFilter(), queryChoice("isActive", ["true", "false"])],
  Object.keys(speakerSorts),
);
