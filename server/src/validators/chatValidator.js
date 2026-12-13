import { checkExact } from "express-validator";
import {
  chatTypes,
  maxMessageLength,
  messageIdPattern,
} from "../constants/chatTypes.js";
import { rejectWrite } from "../services/applicationWrites.js";
import {
  listLayoutValidator,
  queryChoice,
  queryId,
} from "./floorPlanValidator.js";

const idPattern = /^[a-f\d]{24}$/i;
function validId(value) {
  return typeof value === "string" && idPattern.test(value);
}

function requireFields(input, allowed) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.keys(input).some((key) => !allowed.includes(key))
  )
    rejectWrite(400, "Invalid chat payload");
}

export function conversationInput(input) {
  requireFields(input, ["expoId", "conversationType", "exhibitorId"]);
  const { expoId, conversationType, exhibitorId } = input;
  if (
    !validId(expoId) ||
    !Object.values(chatTypes).includes(conversationType) ||
    (exhibitorId !== undefined && !validId(exhibitorId)) ||
    (conversationType !== chatTypes.EXHIBITOR_ORGANIZER && !exhibitorId)
  )
    rejectWrite(
      400,
      "Provide a valid expo, conversation type and exhibitor when required",
    );
  return { expoId, conversationType, exhibitorId };
}

export function messageInput(input, socket = false) {
  requireFields(
    input,
    socket
      ? ["conversationId", "content", "clientMessageId"]
      : ["content", "clientMessageId"],
  );
  const { conversationId, content, clientMessageId } = input;
  if (socket && !validId(conversationId))
    rejectWrite(400, "Enter a valid conversation ID");
  const text = typeof content === "string" ? content.trim() : "";
  if (!text || [...text].length > maxMessageLength)
    rejectWrite(400, "Message must contain 1 to 2000 characters");
  if (
    typeof clientMessageId !== "string" ||
    !messageIdPattern.test(clientMessageId)
  )
    rejectWrite(400, "Provide a UUID v4 clientMessageId");
  return {
    conversationId,
    content: text,
    clientMessageId: clientMessageId.toLowerCase(),
  };
}

export function readInput(input, socket = false) {
  requireFields(
    input,
    socket ? ["conversationId", "lastReadMessageId"] : ["lastReadMessageId"],
  );
  if (
    (socket && !validId(input.conversationId)) ||
    !validId(input.lastReadMessageId)
  )
    rejectWrite(400, "Enter valid conversation and message IDs");
  return input;
}

export function roomInput(input) {
  requireFields(input, ["conversationId"]);
  if (!validId(input.conversationId))
    rejectWrite(400, "Enter a valid conversation ID");
  return input.conversationId;
}

export const emptyChatQuery = checkExact([], { locations: ["query"] });
export const conversationListValidator = listLayoutValidator([
  queryId("expoId"),
  queryChoice("conversationType", Object.values(chatTypes)),
]);
export const messageListValidator = listLayoutValidator(
  [],
  ["newest", "oldest"],
);
