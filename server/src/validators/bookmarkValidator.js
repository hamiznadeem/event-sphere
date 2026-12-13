import { body, checkExact, query } from "express-validator";
import { bookmarkTypes } from "../models/Bookmark.js";
import {
  listLayoutValidator,
  queryChoice,
  queryId,
} from "./floorPlanValidator.js";

function validSessionReference(value, { req, location }) {
  if (req[location]?.bookmarkType !== "session") return value === undefined;
  return typeof value === "string" && /^[a-f\d]{24}$/i.test(value);
}

export const createBookmarkValidator = checkExact(
  [
    body("bookmarkType").isString().bail().isIn(bookmarkTypes),
    body("expoId").isString().bail().isMongoId(),
    body("sessionId")
      .custom(validSessionReference)
      .withMessage("Provide sessionId only for session bookmarks"),
  ],
  { locations: ["body"] },
);

export const bookmarkStatusValidator = checkExact(
  [
    query("bookmarkType").isString().bail().isIn(bookmarkTypes),
    query("expoId").isString().bail().isMongoId(),
    query("sessionId")
      .custom(validSessionReference)
      .withMessage("Provide sessionId only for session bookmarks"),
  ],
  { locations: ["query"] },
);

export const bookmarkListValidator = listLayoutValidator([
  queryId("expoId"),
  queryChoice("bookmarkType", bookmarkTypes),
]);
