import { applicationStatus } from "../constants/applicationStatus.js";
import { expoStatus } from "../constants/expoStatus.js";
import { feedbackStatus } from "../constants/feedbackSupport.js";
import { notificationTypes as types } from "../constants/notificationTypes.js";
import { roles } from "../constants/roles.js";
import { sessionStatus } from "../constants/sessionStatus.js";
import EventRegistration from "../models/EventRegistration.js";
import Exhibitor from "../models/Exhibitor.js";
import Expo from "../models/Expo.js";
import ExpoApplication from "../models/ExpoApplication.js";
import Feedback from "../models/Feedback.js";
import Session from "../models/Session.js";
import SessionRegistration from "../models/SessionRegistration.js";
import { applicationTransaction, rejectWrite } from "./applicationWrites.js";
import {
  activeRegistration,
  lockRegistrationExpo,
} from "./eventRegistrationWrites.js";
import { saveNotices } from "./notificationService.js";
import { lockSignedInUser } from "./participantAccess.js";

export function feedbackTarget({
  feedbackType,
  expoId,
  sessionId,
  exhibitorId,
}) {
  return {
    feedbackType,
    expo: expoId,
    session: sessionId ?? null,
    exhibitor: exhibitorId ?? null,
  };
}

async function approvedExhibitor(expo, exhibitor, session) {
  return ExpoApplication.exists({
    expo: expo.id,
    exhibitor,
    status: applicationStatus.APPROVED,
  }).session(session);
}

async function relatedTarget(expo, target, session) {
  if (target.session) {
    const planned = await Session.findOne({
      _id: target.session,
      expo: expo.id,
    }).session(session);
    if (!planned) rejectWrite(404, "Session not found in this Expo");
    return planned;
  }
  if (target.exhibitor) {
    if (!(await approvedExhibitor(expo, target.exhibitor, session)))
      rejectWrite(404, "Approved exhibitor not found in this Expo");
    const profile = await Exhibitor.findById(target.exhibitor)
      .select("user")
      .session(session);
    if (!profile) rejectWrite(404, "Exhibitor not found");
    return profile;
  }
  return null;
}

async function eligibility(expo, target, user, session = null) {
  const now = new Date();
  if (
    ![expoStatus.PUBLISHED, expoStatus.COMPLETED].includes(expo.status) ||
    expo.startDate > now
  )
    rejectWrite(
      409,
      "Feedback requires an Expo that has started and is published or completed",
    );

  if (user.role === roles.EXHIBITOR && target.feedbackType === "expo") {
    const profile = await Exhibitor.findOne({ user: user.id })
      .select("_id")
      .session(session);
    if (profile && (await approvedExhibitor(expo, profile.id, session))) return;
    rejectWrite(403, "Approved Expo participation is required");
  }
  if (user.role !== roles.ATTENDEE)
    rejectWrite(403, "Only attendees can rate Sessions or exhibitors");
  const registration = await EventRegistration.findOne({
    expo: expo.id,
    attendee: user.id,
    ...activeRegistration,
  })
    .select("_id")
    .session(session);
  if (!registration)
    rejectWrite(403, "An eligible Expo registration is required");

  const related = await relatedTarget(expo, target, session);
  if (target.feedbackType === "session") {
    if (
      ![sessionStatus.PUBLISHED, sessionStatus.COMPLETED].includes(
        related.status,
      ) ||
      related.endTime > now
    )
      rejectWrite(
        409,
        "Feedback requires a Session that has ended and is published or completed",
      );
    if (
      related.registrationRequired &&
      !(await SessionRegistration.exists({
        expo: expo.id,
        session: related.id,
        attendee: user.id,
        eventRegistration: registration.id,
        ...activeRegistration,
      }).session(session))
    )
      rejectWrite(403, "An eligible Session registration is required");
  }
  if (target.feedbackType === "exhibitor" && related.user.equals(user.id))
    rejectWrite(403, "You cannot rate your own exhibitor profile");
}

export async function feedbackEligibility(user, target) {
  const expo = await Expo.findById(target.expo);
  if (!expo) rejectWrite(404, "Expo not found");
  const existing = await Feedback.findOne({ ...target, user: user.id }).select(
    "status",
  );
  if (existing)
    return {
      eligible: false,
      hasExistingFeedback: true,
      existingStatus: existing.status,
    };
  try {
    await eligibility(expo, target, user);
    return { eligible: true, hasExistingFeedback: false };
  } catch (error) {
    if (![403, 409].includes(error.status)) throw error;
    return {
      eligible: false,
      hasExistingFeedback: false,
      reason: error.publicMessage,
    };
  }
}

function feedbackNotice(recipient, type, record, sender, session) {
  return saveNotices(
    [recipient],
    type,
    {
      expo: record.expo,
      sender,
      relatedType: "feedback",
      relatedId: record.id,
      key: type + ":" + record.id + ":" + record.__v,
    },
    session,
  );
}

export async function addFeedback(user, body) {
  const target = feedbackTarget(body);
  try {
    return await applicationTransaction(async (session) => {
      const expo = await lockRegistrationExpo(target.expo, session);
      await lockSignedInUser(user, session);
      await eligibility(expo, target, user, session);
      const [feedback] = await Feedback.create(
        [
          {
            ...target,
            user: user.id,
            rating: body.rating,
            comment: body.comment,
          },
        ],
        { session },
      );
      const notices = await feedbackNotice(
        expo.createdBy,
        types.FEEDBACK_SUBMITTED,
        feedback,
        user.id,
        session,
      );
      return { feedback, notices };
    });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.feedbackType)
      rejectWrite(409, "A feedback record already exists for this target");
    throw error;
  }
}

export async function requireFeedback(filter, session = null) {
  const record = await Feedback.findOne(filter).session(session);
  if (!record) rejectWrite(404, "Feedback not found");
  return record;
}

export async function requireFeedbackOrganizer(feedback, user, session = null) {
  if (
    !(await Expo.exists({ _id: feedback.expo, createdBy: user.id }).session(
      session,
    ))
  )
    rejectWrite(404, "Feedback not found");
}

export function editOwnFeedback(user, feedbackId, changes) {
  return applicationTransaction(async (session) => {
    const record = await requireFeedback(
      { _id: feedbackId, user: user.id },
      session,
    );
    await lockSignedInUser(user, session);
    if (record.status === feedbackStatus.WITHDRAWN)
      rejectWrite(409, "Withdrawn feedback cannot be edited");
    if ("rating" in changes) record.rating = changes.rating;
    if ("comment" in changes) record.comment = changes.comment;
    return record.save({ session });
  });
}

export function withdrawOwnFeedback(user, feedbackId) {
  return applicationTransaction(async (session) => {
    const record = await requireFeedback(
      { _id: feedbackId, user: user.id },
      session,
    );
    await lockSignedInUser(user, session);
    if (record.status === feedbackStatus.WITHDRAWN) return record;
    record.status = feedbackStatus.WITHDRAWN;
    record.withdrawnAt = new Date();
    return record.save({ session });
  });
}

export function moderateFeedback(user, feedbackId, hide, reason) {
  return applicationTransaction(async (session) => {
    const feedback = await requireFeedback({ _id: feedbackId }, session);
    await requireFeedbackOrganizer(feedback, user, session);
    await lockSignedInUser(user, session);
    const expected = hide ? feedbackStatus.ACTIVE : feedbackStatus.HIDDEN;
    if (feedback.status !== expected)
      rejectWrite(
        409,
        hide
          ? "Only active feedback can be hidden"
          : "Only hidden feedback can be restored",
      );
    feedback.status = hide ? feedbackStatus.HIDDEN : feedbackStatus.ACTIVE;
    feedback.moderationReason = hide ? reason : null;
    feedback.moderatedBy = user.id;
    feedback.moderatedAt = new Date();
    await feedback.save({ session });
    const notices = await feedbackNotice(
      feedback.user,
      hide ? types.FEEDBACK_HIDDEN : types.FEEDBACK_RESTORED,
      feedback,
      user.id,
      session,
    );
    return { feedback, notices };
  });
}

export async function requireSummaryAccess(user, target) {
  const expo = await Expo.findById(target.expo);
  if (!expo) rejectWrite(404, "Expo not found");
  if (user.role === roles.ADMIN) {
    if (!expo.createdBy.equals(user.id))
      rejectWrite(404, "Feedback summary not found");
    await relatedTarget(expo, target, null);
  } else if (user.role === roles.EXHIBITOR && target.exhibitor) {
    const profile = await Exhibitor.findOne({
      _id: target.exhibitor,
      user: user.id,
    }).select("_id");
    if (!profile || !(await approvedExhibitor(expo, profile.id, null)))
      rejectWrite(404, "Feedback summary not found");
  } else await eligibility(expo, target, user);
  return expo;
}
