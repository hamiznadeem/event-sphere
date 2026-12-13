import {
  adminDashboard,
  attendeeDashboard,
  exhibitorDashboard,
} from "../services/dashboardService.js";
import { feedbackSupportDashboard } from "../services/feedbackSupportAnalytics.js";
import { reportWindow } from "../utils/analyticsDates.js";

function send(res, data) {
  return res.json({
    success: true,
    message: "Dashboard statistics retrieved",
    data,
  });
}

export async function getAdminDashboard(req, res) {
  const now = new Date();
  const period = reportWindow(req.query, "UTC", now);
  const [dashboard, feedbackSupport] = await Promise.all([
    adminDashboard(req.user, period, now),
    feedbackSupportDashboard(req.user),
  ]);
  return send(res, { period, ...dashboard, ...feedbackSupport });
}

export async function getExhibitorDashboard(req, res) {
  const now = new Date();
  const period = reportWindow(req.query, "UTC", now);
  const [dashboard, feedbackSupport] = await Promise.all([
    exhibitorDashboard(req.user, period, now),
    feedbackSupportDashboard(req.user),
  ]);
  return send(res, { period, ...dashboard, ...feedbackSupport });
}

export async function getAttendeeDashboard(req, res) {
  const [dashboard, feedbackSupport] = await Promise.all([
    attendeeDashboard(req.user, new Date()),
    feedbackSupportDashboard(req.user),
  ]);
  return send(res, { ...dashboard, ...feedbackSupport });
}
