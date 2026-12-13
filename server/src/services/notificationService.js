import {
  activeApplicationStatuses,
  applicationStatus,
} from "../constants/applicationStatus.js";
import { eventRegistrationStatus } from "../constants/eventRegistrationStatus.js";
import {
  notificationDefaults,
  notificationTypes as types,
} from "../constants/notificationTypes.js";
import EventRegistration from "../models/EventRegistration.js";
import Exhibitor from "../models/Exhibitor.js";
import ExpoApplication from "../models/ExpoApplication.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { rejectWrite } from "./applicationWrites.js";

const wording = {
  [types.FEEDBACK_SUBMITTED]: [
    "New Expo feedback",
    "A participant submitted feedback for your Expo.",
  ],
  [types.FEEDBACK_HIDDEN]: [
    "Feedback visibility changed",
    "The organizer hid your feedback. Open it for details.",
  ],
  [types.FEEDBACK_RESTORED]: [
    "Feedback restored",
    "Your feedback is included in active ratings again.",
  ],
  [types.SUPPORT_TICKET_CREATED]: [
    "New support ticket",
    "A support request is available in your authorized queue.",
  ],
  [types.SUPPORT_TICKET_ASSIGNED]: [
    "Support ticket assigned",
    "A support ticket was assigned to you.",
  ],
  [types.SUPPORT_REPLY_RECEIVED]: [
    "New support reply",
    "A participant replied to a support ticket.",
  ],
  [types.SUPPORT_TICKET_RESOLVED]: [
    "Support ticket resolved",
    "Open your ticket to review the resolution.",
  ],
  [types.SUPPORT_TICKET_REOPENED]: [
    "Support ticket reopened",
    "A resolved support ticket is back in progress.",
  ],
  [types.SUPPORT_TICKET_CLOSED]: [
    "Support ticket closed",
    "A support ticket was finalized.",
  ],
  [types.EXPO_PUBLISHED]: [
    "Expo published",
    "An Expo you participate in is now public.",
  ],
  [types.EXPO_UPDATED]: [
    "Expo details changed",
    "Important Expo details have changed. Review the latest event information.",
  ],
  [types.EXPO_CANCELLED]: [
    "Expo cancelled",
    "An Expo you participate in has been cancelled.",
  ],
  [types.APPLICATION_SUBMITTED]: [
    "New exhibitor application",
    "An exhibitor submitted an application for your Expo.",
  ],
  [types.APPLICATION_APPROVED]: [
    "Application approved",
    "Your application was approved. Check your dashboard for booth details.",
  ],
  [types.APPLICATION_REJECTED]: [
    "Application rejected",
    "Your application was declined. See your application for details.",
  ],
  [types.APPLICATION_WITHDRAWN]: [
    "Application withdrawn",
    "An exhibitor withdrew their application for your Expo.",
  ],
  [types.BOOTH_RESERVED]: [
    "Booth reservation requested",
    "An exhibitor requested a booth at your Expo.",
  ],
  [types.BOOTH_RESERVATION_APPROVED]: [
    "Booth reservation approved",
    "Your booth reservation was approved.",
  ],
  [types.BOOTH_RESERVATION_REJECTED]: [
    "Booth reservation rejected",
    "Your booth reservation was declined.",
  ],
  [types.BOOTH_RESERVATION_CANCELLED]: [
    "Booth reservation cancelled",
    "A booth reservation was cancelled.",
  ],
  [types.BOOTH_ALLOCATED]: [
    "Booth allocated",
    "The organizer allocated a booth to your company.",
  ],
  [types.EVENT_REGISTRATION_CONFIRMED]: [
    "Expo registration confirmed",
    "You are registered for the Expo.",
  ],
  [types.EVENT_REGISTRATION_CANCELLED]: [
    "Expo registration cancelled",
    "Your Expo registration and any linked active session bookings have been cancelled.",
  ],
  [types.SESSION_REGISTRATION_CONFIRMED]: [
    "Session registration confirmed",
    "You are registered for the session.",
  ],
  [types.SESSION_REGISTRATION_CANCELLED]: [
    "Session registration cancelled",
    "Your session registration was cancelled.",
  ],
  [types.SESSION_UPDATED]: [
    "Session details changed",
    "A session you registered for has changed. Review its latest details.",
  ],
  [types.SESSION_CANCELLED]: [
    "Session cancelled",
    "A session you registered for or bookmarked has been cancelled.",
  ],
  [types.EXPO_REMINDER]: ["Upcoming Expo", "Your registered Expo starts soon."],
  [types.SESSION_REMINDER]: [
    "Upcoming registered session",
    "Your registered session starts soon.",
  ],
  [types.BOOKMARKED_SESSION_REMINDER]: [
    "Upcoming bookmarked session",
    "A bookmarked session starts soon. A bookmark does not reserve a seat.",
  ],
  [types.NEW_MESSAGE]: [
    "New chat message",
    "You received a new message in an Expo conversation.",
  ],
};

export function effectivePreferences(values = {}) {
  return Object.fromEntries(
    Object.entries(notificationDefaults).map(([key, fallback]) => [
      key,
      values?.[key] ?? fallback,
    ]),
  );
}

export function notificationCount(userId) {
  return Notification.countDocuments({
    recipient: userId,
    dismissedAt: null,
    isRead: false,
  });
}

export async function expoRecipients(expoId, session, includePending = false) {
  const attendees = await EventRegistration.distinct("attendee", {
    expo: expoId,
    status: eventRegistrationStatus.REGISTERED,
  }).session(session);
  const exhibitors = await ExpoApplication.distinct("exhibitor", {
    expo: expoId,
    status: {
      $in: includePending
        ? activeApplicationStatuses
        : [applicationStatus.APPROVED],
    },
  }).session(session);
  const companies = await Exhibitor.distinct("user", {
    _id: { $in: exhibitors },
  }).session(session);
  return [...attendees, ...companies];
}

export async function saveNotices(recipientIds, type, details, session) {
  const ids = [...new Set(recipientIds.filter(Boolean).map(String))];
  if (!ids.length) return [];
  const { preference, key, expo, sender, relatedType, relatedId, detail } =
    details;
  const filter = { _id: { $in: ids }, isActive: true };
  if (preference)
    filter["notificationPreferences." + preference] = notificationDefaults[
      preference
    ]
      ? { $ne: false }
      : true;
  const recipients = await User.find(filter).select("_id").session(session);
  if (!recipients.length) return [];
  if (!session)
    rejectWrite(503, "This operation requires a MongoDB replica set");
  const [title, description] = wording[type];
  const message = detail ? description + " " + detail : description;
  const deduplicationKey = key ?? type + ":" + relatedId;
  const notices = [];
  for (let start = 0; start < recipients.length; start += 100) {
    const now = new Date();
    const batch = recipients.slice(start, start + 100).map(({ _id }) => ({
      updateOne: {
        filter: { recipient: _id, deduplicationKey },
        update: {
          $setOnInsert: {
            recipient: _id,
            sender: sender ?? null,
            expo: expo ?? null,
            type,
            title,
            message: message.slice(0, 500),
            relatedType,
            relatedId,
            deduplicationKey,
            isRead: false,
            readAt: null,
            dismissedAt: null,
            createdAt: now,
            updatedAt: now,
          },
        },
        upsert: true,
        timestamps: false,
      },
    }));
    const result = await Notification.bulkWrite(batch, {
      session,
      timestamps: false,
    });
    const inserted = Object.values(result.upsertedIds);
    if (inserted.length) {
      notices.push(
        ...(await Notification.find({ _id: { $in: inserted } }).session(
          session,
        )),
      );
    }
  }
  return notices;
}

export async function publishNotices(
  req,
  notices = [],
  live,
  analyticsExpoId = live?.expoId,
) {
  const delivery = req.app.locals.notifications;
  await delivery?.publish(notices);
  if (live) await delivery?.live(live);
  if (analyticsExpoId)
    await req.app.locals.analytics?.changed([analyticsExpoId]);
}
