import Expo from "../models/Expo.js";
import { rejectWrite } from "../services/applicationWrites.js";
import {
  feedbackAnalytics,
  supportAnalytics,
} from "../services/feedbackSupportAnalytics.js";
import { supportQueueScope } from "../services/supportService.js";
import { reportWindow } from "../utils/analyticsDates.js";

async function ownedExpo(id, user) {
  const expo = await Expo.findOne({ _id: id, createdBy: user.id }).select(
    "title timezone",
  );
  if (!expo) rejectWrite(404, "Expo analytics not found");
  return expo;
}

export async function getExpoFeedbackAnalytics(req, res) {
  const expo = await ownedExpo(req.params.expoId, req.user);
  const period = reportWindow(req.query, expo.timezone ?? "UTC");
  return res.json({
    success: true,
    message: "Expo feedback analytics retrieved",
    data: {
      expoId: expo.id,
      period,
      ...(await feedbackAnalytics(expo, period)),
    },
  });
}

export async function getSupportAnalytics(req, res) {
  const expo = req.query.expoId
    ? await ownedExpo(req.query.expoId, req.user)
    : null;
  const filter = expo
    ? { expo: expo._id }
    : await supportQueueScope(req.user._id);
  const period = reportWindow(req.query, expo?.timezone ?? "UTC");
  return res.json({
    success: true,
    message: "Support analytics retrieved",
    data: {
      expoId: expo?.id ?? null,
      period,
      ...(await supportAnalytics(filter, period)),
    },
  });
}
