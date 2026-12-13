import { Types } from "mongoose";
import Expo from "../models/Expo.js";
import Feedback from "../models/Feedback.js";
import { rejectWrite } from "../services/applicationWrites.js";
import { ratingSummary } from "../services/feedbackSupportAnalytics.js";
import {
  addFeedback,
  editOwnFeedback,
  feedbackEligibility,
  feedbackTarget,
  moderateFeedback,
  requireFeedback,
  requireFeedbackOrganizer,
  requireSummaryAccess,
  withdrawOwnFeedback,
} from "../services/feedbackService.js";
import { publishNotices } from "../services/notificationService.js";
import { reportWindow, withinPeriod } from "../utils/analyticsDates.js";
import { listLayoutRecords, literalSearch } from "../utils/layoutQueries.js";

const targetLabels = [
  { path: "expo", select: "title" },
  { path: "session", select: "title" },
  { path: "exhibitor", select: "companyName" },
];

function send(res, message, data, status = 200) {
  return res.status(status).json({ success: true, message, data });
}

export async function createFeedback(req, res) {
  const { feedback, notices } = await addFeedback(req.user, req.body);
  await publishNotices(req, notices, null, feedback.expo);
  return send(res, "Feedback submitted", { feedback: feedback.toView() }, 201);
}

async function list(req, res, admin) {
  const { expoId, feedbackType, status, rating, search, fromDate } = req.query;
  const filter = {};
  let timezone = "UTC";
  if (admin) {
    const owners = { createdBy: req.user.id };
    if (expoId) {
      const expo = await Expo.findOne({ ...owners, _id: expoId }).select(
        "timezone",
      );
      if (!expo) rejectWrite(404, "Expo feedback not found");
      filter.expo = expo.id;
      timezone = expo.timezone ?? "UTC";
    } else filter.expo = { $in: await Expo.distinct("_id", owners) };
  } else {
    filter.user = req.user.id;
    if (expoId) filter.expo = expoId;
  }
  if (feedbackType) filter.feedbackType = feedbackType;
  if (status) filter.status = status;
  if (rating) filter.rating = Number(rating);
  if (fromDate)
    filter.createdAt = withinPeriod(reportWindow(req.query, timezone));
  const match = literalSearch(search);
  if (match) filter.comment = match;
  const { records, pagination } = await listLayoutRecords(
    Feedback,
    filter,
    req.query,
    "totalFeedback",
    (query) => query.populate(targetLabels),
  );
  return send(res, "Feedback retrieved", {
    feedback: records.map((row) => row.toView(admin)),
    pagination,
  });
}

export const getMyFeedback = (req, res) => list(req, res, false);
export const getAllFeedback = (req, res) => list(req, res, true);

async function details(req, res, admin) {
  const { feedbackId } = req.params;
  const feedback = await requireFeedback({
    _id: feedbackId,
    ...(admin ? {} : { user: req.user.id }),
  });
  if (admin) await requireFeedbackOrganizer(feedback, req.user);
  await feedback.populate(targetLabels);
  return send(res, "Feedback retrieved", { feedback: feedback.toView(admin) });
}

export const getMyFeedbackDetails = (req, res) => details(req, res, false);
export const getFeedbackDetails = (req, res) => details(req, res, true);

export async function updateFeedback(req, res) {
  if (!Object.keys(req.body ?? {}).length)
    rejectWrite(400, "Provide a rating or comment");
  const feedback = await editOwnFeedback(
    req.user,
    req.params.feedbackId,
    req.body,
  );
  await publishNotices(req, [], null, feedback.expo);
  return send(res, "Feedback updated", { feedback: feedback.toView() });
}

export async function withdrawFeedback(req, res) {
  const feedback = await withdrawOwnFeedback(req.user, req.params.feedbackId);
  await publishNotices(req, [], null, feedback.expo);
  return send(res, "Feedback withdrawn", { feedback: feedback.toView() });
}

async function moderate(req, res, hide) {
  const { feedback, notices } = await moderateFeedback(
    req.user,
    req.params.feedbackId,
    hide,
    req.body?.reason,
  );
  await publishNotices(req, notices, null, feedback.expo);
  return send(res, hide ? "Feedback hidden" : "Feedback restored", {
    feedback: feedback.toView(true),
  });
}

export const hideFeedback = (req, res) => moderate(req, res, true);
export const restoreFeedback = (req, res) => moderate(req, res, false);

export async function getFeedbackEligibility(req, res) {
  const result = await feedbackEligibility(req.user, feedbackTarget(req.query));
  return send(res, "Feedback eligibility retrieved", result);
}

export async function getFeedbackSummary(req, res) {
  const target = feedbackTarget(req.query);
  const expo = await requireSummaryAccess(req.user, target);
  const result = await ratingSummary({
    ...target,
    expo: expo._id,
    session: target.session ? new Types.ObjectId(target.session) : null,
    exhibitor: target.exhibitor ? new Types.ObjectId(target.exhibitor) : null,
  });
  return send(res, "Feedback summary retrieved", result);
}
